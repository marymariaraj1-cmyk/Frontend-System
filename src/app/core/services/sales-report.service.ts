import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../models/api-response';
import {
  BuyerSalesReportItem,
  BuyerSalesReportRow,
  CurrentDayProfitRow,
  CurrentDayProfitSalesDetail,
  FarmerSalesDetail,
  FarmerSalesReportItem,
  FarmerSalesReportRow,
  ReportPage,
  SalesDetailsPage,
} from '../models/report';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class SalesReportService {
  private readonly api = inject(ApiService);

  getFarmerSalesReport(
    fromDate: string,
    toDate: string,
  ): Observable<ApiResponse<FarmerSalesReportRow[]>> {
    return this.api.post<FarmerSalesReportRow[]>('/farmer-sales-report/data', {
      fromDate,
      toDate,
    });
  }

  getBuyerSalesReport(
    fromDate: string,
    toDate: string,
  ): Observable<ApiResponse<BuyerSalesReportRow[]>> {
    return this.api.post<BuyerSalesReportRow[]>('/buyer-sales-report/data', {
      fromDate,
      toDate,
    });
  }

  getCurrentDayProfit(
    fromDate: string,
    toDate: string,
  ): Observable<ApiResponse<CurrentDayProfitRow[]>> {
    return this.api.get<CurrentDayProfitRow[]>(
      `/current-day-profit/data?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`,
    );
  }

  getCurrentDayProfitSalesDetails(
    farmerId: string,
    fromDate: string,
    toDate: string,
  ): Observable<ApiResponse<CurrentDayProfitSalesDetail[]>> {
    return this.api.post<CurrentDayProfitSalesDetail[]>('/current-day-profit/sales-details', {
      farmerId,
      from: fromDate,
      to: toDate,
    });
  }

  getFarmerSalesReportPage(body: Record<string, unknown>): Observable<ApiResponse<ReportPage<FarmerSalesReportRow>>> {
    return this.api.post<ReportPage<FarmerSalesReportRow>>('/farmer-sales-report/page', body);
  }

  getFarmerSalesDetails(farmerId: string, fromDate: string, toDate: string): Observable<ApiResponse<FarmerSalesDetail>> {
    const q = `farmerId=${encodeURIComponent(farmerId)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`;
    return this.api.get<FarmerSalesDetail>(`/farmer-sales-report/details?${q}`);
  }

  getBuyerSalesReportPage(body: Record<string, unknown>): Observable<ApiResponse<ReportPage<BuyerSalesReportRow>>> {
    return this.api.post<ReportPage<BuyerSalesReportRow>>('/buyer-sales-report/page', body);
  }

  getBuyerSalesDetails(buyerId: string, fromDate: string, toDate: string): Observable<ApiResponse<BuyerSalesReportItem[]>> {
    const q = `buyerId=${encodeURIComponent(buyerId)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`;
    return this.api.get<BuyerSalesReportItem[]>(`/buyer-sales-report/details?${q}`);
  }

  getCurrentDayProfitPage(body: Record<string, unknown>): Observable<ApiResponse<ReportPage<CurrentDayProfitRow>>> {
    return this.api.post<ReportPage<CurrentDayProfitRow>>('/current-day-profit/page', body);
  }

  getCurrentDayProfitSalesDetailsPage(
    body: Record<string, unknown>,
  ): Observable<ApiResponse<SalesDetailsPage>> {
    return this.api.post<SalesDetailsPage>('/current-day-profit/sales-details/page', body);
  }

  getFarmerSalesAllDetailsPage(
    body: Record<string, unknown>,
  ): Observable<ApiResponse<ReportPage<FarmerSalesReportItem>>> {
    return this.api.post<ReportPage<FarmerSalesReportItem>>('/farmer-sales-report/details/page', body);
  }

  getBuyerSalesAllDetailsPage(
    body: Record<string, unknown>,
  ): Observable<ApiResponse<ReportPage<BuyerSalesReportItem>>> {
    return this.api.post<ReportPage<BuyerSalesReportItem>>('/buyer-sales-report/details/page', body);
  }
}
