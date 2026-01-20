import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import type { ForecastData, TimeSeriesPoint } from 'src/stores/forecast';

type FilterOptions = {
   cityOptions: any[];
   provinceOptions: any[];
   instansiOptions: any[];
};

export function generateForecastPDF(data: ForecastData, filters: any, options: FilterOptions) {
   const doc = new jsPDF();
   const pageWidth = doc.internal.pageSize.getWidth();
   let yPosition = 20;

   // Title
   doc.setFontSize(20);
   doc.setFont('helvetica', 'bold');
   doc.text('Forecasting Data Kriminal', pageWidth / 2, yPosition, { align: 'center' });
   yPosition += 10;

   // Generation Date and Time
   doc.setFontSize(10);
   doc.setFont('helvetica', 'normal');
   const now = new Date();
   const dateStr = now.toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
   });
   const timeStr = now.toLocaleTimeString('id-ID');
   doc.text(`Generated: ${dateStr} at ${timeStr}`, pageWidth / 2, yPosition, { align: 'center' });
   yPosition += 15;

   // Applied Filters Section
   doc.setFontSize(14);
   doc.setFont('helvetica', 'bold');
   doc.text('Applied Filters', 14, yPosition);
   yPosition += 7;

   doc.setFontSize(10);
   doc.setFont('helvetica', 'normal');

   const filterLines: string[] = [];
   if (filters.year > 0) filterLines.push(`Year: ${filters.year}`);
   if (filters.month > 0) {
      const monthNames = [
         '',
         'January',
         'February',
         'March',
         'April',
         'May',
         'June',
         'July',
         'August',
         'September',
         'October',
         'November',
         'December',
      ];
      filterLines.push(`Month: ${monthNames[filters.month]}`);
   }
   if (filters.province_id) {
      const province = options.provinceOptions.find((p) => p.id === filters.province_id);
      if (province) filterLines.push(`Province: ${province.name}`);
   }
   if (filters.city_id) {
      const city = options.cityOptions.find((c) => c.id === filters.city_id);
      if (city) filterLines.push(`City: ${city.name}`);
   }
   if (filters.instansi_id) {
      const instansi = options.instansiOptions.find((i) => i.id === filters.instansi_id);
      if (instansi) filterLines.push(`Instansi: ${instansi.title}`);
   }
   filterLines.push(`Forecast Period: ${filters.forecast_months} months`);

   filterLines.forEach((line) => {
      doc.text(line, 14, yPosition);
      yPosition += 5;
   });
   yPosition += 5;

   // Model Information Section
   doc.setFontSize(14);
   doc.setFont('helvetica', 'bold');
   doc.text('Model Information', 14, yPosition);
   yPosition += 7;

   doc.setFontSize(10);
   doc.setFont('helvetica', 'normal');
   doc.text(`Method: ${data.parameters.method}`, 14, yPosition);
   yPosition += 5;
   doc.text(
      `ARIMA Order (p, d, q): (${data.parameters.p}, ${data.parameters.d}, ${data.parameters.q})`,
      14,
      yPosition
   );
   yPosition += 5;
   doc.text(`Historical Data Points: ${data.historical.length}`, 14, yPosition);
   yPosition += 5;
   doc.text(`Forecast Points: ${data.forecast.length}`, 14, yPosition);
   yPosition += 10;

   // Model Evaluation Section
   doc.setFontSize(14);
   doc.setFont('helvetica', 'bold');
   doc.text('Model Evaluation', 14, yPosition);
   yPosition += 7;

   doc.setFontSize(10);
   doc.setFont('helvetica', 'normal');
   doc.text(`MAE (Mean Absolute Error): ${data.mae.toFixed(2)}`, 14, yPosition);
   yPosition += 5;
   doc.text(`RMSE (Root Mean Squared Error): ${data.rmse.toFixed(2)}`, 14, yPosition);
   yPosition += 5;
   doc.text(`MAPE (Mean Absolute Percentage Error): ${data.mape.toFixed(2)}%`, 14, yPosition);
   yPosition += 5;
   doc.setFontSize(8);
   doc.setTextColor(100);
   doc.text('Lower values indicate better forecast accuracy', 14, yPosition);
   doc.setTextColor(0);
   yPosition += 10;

   // Historical Data Table
   doc.setFontSize(14);
   doc.setFont('helvetica', 'bold');
   doc.text('Historical Data', 14, yPosition);
   yPosition += 5;

   const historicalTableData = data.historical.map((point) => [
      point.label,
      point.value.toFixed(2),
   ]);

   autoTable(doc, {
      startY: yPosition,
      head: [['Period', 'Crime Count']],
      body: historicalTableData,
      theme: 'grid',
      headStyles: { fillColor: [54, 162, 235] },
      margin: { left: 14, right: 14 },
   });

   yPosition = (doc as any).lastAutoTable.finalY + 10;

   // Check if we need a new page
   if (yPosition > 250) {
      doc.addPage();
      yPosition = 20;
   }

   // Forecast Data Table
   doc.setFontSize(14);
   doc.setFont('helvetica', 'bold');
   doc.text('Forecast Data', 14, yPosition);
   yPosition += 5;

   const forecastTableData = data.forecast.map((point) => [point.label, point.value.toFixed(2)]);

   autoTable(doc, {
      startY: yPosition,
      head: [['Period', 'Predicted Crime Count']],
      body: forecastTableData,
      theme: 'grid',
      headStyles: { fillColor: [255, 99, 132] },
      margin: { left: 14, right: 14 },
   });

   // Footer - Credit
   const finalY = (doc as any).lastAutoTable.finalY || yPosition;
   const footerY = doc.internal.pageSize.getHeight() - 15;

   doc.setFontSize(8);
   doc.setFont('helvetica', 'italic');
   doc.setTextColor(100);
   doc.text('Dibuat oleh AL (https://instagram.com/hiamalif)', pageWidth / 2, footerY, {
      align: 'center',
   });

   // === ADD GLOSSARY / EXPLANATION SECTION ===
   doc.addPage();
   yPosition = 20;

   doc.setFontSize(16);
   doc.setFont('helvetica', 'bold');
   doc.text('Metodologi & Rumus Matematis', 14, yPosition);
   yPosition += 10;

   // 1. Data Preprocessing
   doc.setFontSize(12);
   doc.setFont('helvetica', 'bold');
   doc.text('1. Preprocessing Data', 14, yPosition);
   yPosition += 7;
   doc.setFontSize(10);
   doc.setFont('helvetica', 'normal');

   let prepText =
      'Sebelum pemodelan, data mentah diproses melalui tahapan berikut untuk memastikan kualitas input:\n\n' +
      'A. Outlier Handling (IQR Capping)\n' +
      '   Digunakan jika opsi "Cap Outlier" aktif. Mendeteksi dan membatasi nilai ekstrim.\n' +
      '   Batas Bawah = Q1 - 1.5 * IQR\n' +
      '   Batas Atas = Q3 + 1.5 * IQR\n' +
      '   Dimana IQR (Interquartile Range) = Q3 - Q1.\n\n' +
      'B. Transformasi Logaritma\n' +
      '   Digunakan jika opsi "Log Transform" aktif. Menstabilkan varians data.\n' +
      "   Formula: y' = ln(1 + y)\n" +
      '   (Ditambahkan 1 untuk menangani nilai 0).';

   let splitPrep = doc.splitTextToSize(prepText, pageWidth - 28);
   doc.text(splitPrep, 14, yPosition);
   yPosition += splitPrep.length * 5 + 5;

   // 2. Forecasting Method & Formula
   // Check if we need new page
   if (yPosition > 220) {
      doc.addPage();
      yPosition = 20;
   }

   const methodKey = data.parameters.method.toUpperCase();
   doc.setFontSize(12);
   doc.setFont('helvetica', 'bold');
   doc.text(`2. Metode Forecasting: ${methodKey}`, 14, yPosition);
   yPosition += 7;
   doc.setFontSize(10);
   doc.setFont('helvetica', 'normal');

   let methodText = '';

   if (methodKey.includes('SMA')) {
      methodText =
         'Simple Moving Average (SMA) menghitung rata-rata dari n periode terakhir.\n\n' +
         'Rumus:\n' +
         '   Ft+1 = (Yt + Yt-1 + ... + Yt-n+1) / n\n\n' +
         'Dimana:\n' +
         '   Ft+1 = Nilai prediksi periode berikutnya\n' +
         '   Yt   = Nilai aktual periode t\n' +
         '   n    = Window size (Jumlah periode yang dirata-rata)';
   } else if (methodKey.includes('ARIMA')) {
      methodText =
         'ARIMA (Auto-Regressive Integrated Moving Average) memodelkan korelasi antar waktu.\n' +
         'Parameter (p,d,q) ditentukan secara otomatis menggunakan Grid Search berdasarkan nilai AIC terkecil.\n\n' +
         'Rumus Umum ARIMA(p,d,q):\n' +
         '   (1 - \u03A61L - ... - \u03A6pL^p) (1 - L)^d Yt = c + (1 + \u03981L + ... + \u0398qL^q) \u03B5t\n\n' +
         'Dimana:\n' +
         '   p = Order Auto Regressive (AR)\n' +
         '   d = Order Differencing (I)\n' +
         '   q = Order Moving Average (MA)\n' +
         '   L = Lag operator';
   } else if (methodKey.includes('PROPHET')) {
      methodText =
         'Prophet adalah model dekomposisi aditif yang dikembangkan oleh Facebook Core Data Science.\n\n' +
         'Rumus:\n' +
         '   y(t) = g(t) + s(t) + h(t) + \u03B5t\n\n' +
         'Dimana:\n' +
         '   g(t) = Fungsi tren (growth) non-periodik\n' +
         '   s(t) = Perubahan periodik (seasonality - tahunan/bulanan)\n' +
         '   h(t) = Efek hari libur (holidays)\n' +
         '   \u03B5t   = Error term (distribusi normal)';
   } else {
      methodText = `Metode ${methodKey} digunakan. Detail spesifik untuk metode ini tidak tersedia dalam template ini.`;
   }

   let splitMethod = doc.splitTextToSize(methodText, pageWidth - 28);
   doc.text(splitMethod, 14, yPosition);
   yPosition += splitMethod.length * 5 + 5;

   // 3. Evaluation Metrics Formulas
   if (yPosition > 200) {
      doc.addPage();
      yPosition = 20;
   }

   doc.setFontSize(12);
   doc.setFont('helvetica', 'bold');
   doc.text('3. Metrik Evaluasi (Rumus Error)', 14, yPosition);
   yPosition += 7;
   doc.setFontSize(10);
   doc.setFont('helvetica', 'normal');

   const evalFormulas =
      'Evaluasi dilakukan dengan membandingkan data aktual (yi) dengan hasil prediksi (\u0177i) pada data historis (In-Sample Testing).\n\n' +
      'A. MAE (Mean Absolute Error)\n' +
      '   Rata-rata selisih mutlak. Mengukur besarnya kesalahan rata-rata.\n' +
      '   MAE = (1/n) * \u03A3 |yi - \u0177i|\n\n' +
      'B. RMSE (Root Mean Squared Error)\n' +
      '   Akar dari rata-rata kuadrat selisih. Memberikan penalti lebih besar pada error yang besar (outlier).\n' +
      '   RMSE = \u221A( (1/n) * \u03A3 (yi - \u0177i)\u00B2 )\n\n' +
      'C. MAPE (Mean Absolute Percentage Error)\n' +
      '   Rata-rata persentase kesalahan relatif terhadap nilai asli.\n' +
      '   MAPE = (100%/n) * \u03A3 |(yi - \u0177i) / yi|';

   let splitEval = doc.splitTextToSize(evalFormulas, pageWidth - 28);
   doc.text(splitEval, 14, yPosition);
   yPosition += splitEval.length * 5 + 10;

   // Footer - Credit (again for the last page)
   const footerY2 = doc.internal.pageSize.getHeight() - 15;
   doc.setFontSize(8);
   doc.setFont('helvetica', 'italic');
   doc.setTextColor(100);
   doc.text('Dibuat oleh Sistem Prediksi Kriminal powered by Zeettt', pageWidth / 2, footerY2, {
      align: 'center',
   });

   // Save PDF
   const filename = `Crime_Forecast_${new Date().getTime()}.pdf`;
   doc.save(filename);
}
