import { Component, ElementRef, computed, input, model, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface DropdownPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight?: number;
}

@Component({
  selector: 'app-autocomplete',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './autocomplete.html',
  styleUrl: './autocomplete.css',
})
export class AutocompleteComponent {
  readonly value = model('');
  readonly items = input<string[]>([]);
  readonly placeholder = input('');
  readonly invalid = input(false);
  readonly expanded = input(true);
  readonly onSelect = output<string>();
  readonly blur = output<void>();
  readonly enter = output<void>();

  readonly open = signal(false);
  readonly highlight = signal(-1);
  readonly position = signal<DropdownPosition | null>(null);

  private readonly wrapper = viewChild.required<ElementRef<HTMLDivElement>>('wrapper');
  private readonly dropdown = viewChild<ElementRef<HTMLDivElement>>('dropdown');

  readonly filtered = computed(() => {
    const query = this.value().trim().toLowerCase();
    const list = this.items() ?? [];
    if (query === '') {
      return [];
    }
    return list.filter((item) => item.toLowerCase().includes(query));
  });

  onInput(): void {
    if (this.filtered().length > 0) {
      this.openDropdown();
    } else {
      this.closeDropdown();
    }
    this.highlight.set(-1);
  }

  onFocus(): void {
    if (this.value().trim() !== '' && this.filtered().length > 0) {
      this.openDropdown();
    }
  }

  onKeydown(event: KeyboardEvent): void {
    const list = this.filtered();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this.open()) {
        this.openDropdown();
      }
      this.highlight.set(Math.min(this.highlight() + 1, list.length - 1));
      this.scrollHighlightedIntoView();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.highlight.set(Math.max(this.highlight() - 1, 0));
      this.scrollHighlightedIntoView();
    } else if (event.key === 'Enter') {
      if (this.open() && this.highlight() >= 0 && this.highlight() < list.length) {
        event.preventDefault();
        this.select(list[this.highlight()]);
      } else {
        this.enter.emit();
      }
    } else if (event.key === 'Escape') {
      if (this.open()) {
        event.preventDefault();
        this.closeDropdown();
      }
    } else if (event.key === 'Tab') {
      if (this.open() && this.highlight() >= 0 && this.highlight() < list.length) {
        this.select(list[this.highlight()]);
      }
    }
  }

  handleBlur(): void {
    this.blur.emit();
    setTimeout(() => this.closeDropdown(), 200);
  }

  select(item: string): void {
    this.value.set(item);
    this.onSelect.emit(item);
    this.closeDropdown();
    this.highlight.set(-1);
  }

  private openDropdown(): void {
    const el = this.wrapper().nativeElement;
    const rect = el.getBoundingClientRect();
    if (this.expanded()) {
      const padding = 8;
      const spaceBelow = Math.max(0, window.innerHeight - rect.bottom - padding);
      const spaceAbove = Math.max(0, rect.top - padding);
      const openAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
      const maxHeight = Math.max(120, Math.min(520, openAbove ? spaceAbove : spaceBelow));
      this.position.set(
        openAbove
          ? { bottom: window.innerHeight - rect.top + 2, left: rect.left, width: rect.width, maxHeight }
          : { top: rect.bottom + 2, left: rect.left, width: rect.width, maxHeight },
      );
    } else {
      this.position.set({ top: rect.bottom + 2, left: rect.left, width: rect.width });
    }
    this.open.set(true);
    this.addWindowListeners();
  }

  private scrollHighlightedIntoView(): void {
    if (!this.expanded()) {
      return;
    }
    setTimeout(() => {
      const container = this.dropdown()?.nativeElement;
      const item = container?.querySelector<HTMLElement>('.autocomplete-item.highlighted');
      if (!container || !item) {
        return;
      }
      const itemTop = item.offsetTop;
      const itemBottom = itemTop + item.offsetHeight;
      if (itemTop < container.scrollTop) {
        container.scrollTop = itemTop;
      } else if (itemBottom > container.scrollTop + container.clientHeight) {
        container.scrollTop = itemBottom - container.clientHeight;
      }
    });
  }

  private closeDropdown(): void {
    this.open.set(false);
    this.position.set(null);
    this.removeWindowListeners();
  }

  private readonly handleWindowChange = (event: Event): void => {
    if (
      this.expanded() &&
      event.type === 'scroll' &&
      event.target instanceof Node &&
      this.dropdown()?.nativeElement.contains(event.target)
    ) {
      return;
    }
    this.closeDropdown();
  };

  private addWindowListeners(): void {
    window.addEventListener('scroll', this.handleWindowChange, true);
    window.addEventListener('resize', this.handleWindowChange);
  }

  private removeWindowListeners(): void {
    window.removeEventListener('scroll', this.handleWindowChange, true);
    window.removeEventListener('resize', this.handleWindowChange);
  }
}
