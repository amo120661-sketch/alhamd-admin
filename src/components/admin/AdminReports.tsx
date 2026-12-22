import { Download, FileSpreadsheet, FileText, Upload } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import type { AdminUserRecord, OrderRecord } from '../../types/store';
import { formatCurrency, getOrderStatusLabel, type StoreProduct } from '../../utils/storeLogic';

function downloadBlob(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toCsv(rows: string[][]): string {
  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return '\ufeff' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
}

function openPrintTable(title: string, headers: string[], rows: string[][]) {
  const win = window.open('', '_blank');
  if (!win) return;
  const th = headers.map((h) => `<th>${h}</th>`).join('');
  const tr = rows
    .map((r) => `<tr>${r.map((c) => `<td>${c ?? ''}</td>`).join('')}</tr>`)
    .join('');
  win.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/><title>${title}</title>
  <style>
    body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#1c1917}
    h1{font-size:20px;margin:0 0 6px}
    p{color:#57534e;font-size:12px;margin:0 0 16px}
    table{width:100%;border-collapse:collapse;font-size:12px}
    th,td{border:1px solid #d6d3d1;padding:8px;text-align:right;vertical-align:top}
    th{background:#f5f5f4;font-weight:700}
    @media print{body{padding:0}}
  </style></head><body>
  <h1>${title}</h1>
  <p>تاريخ التصدير: ${new Date().toLocaleString('ar-EG')}</p>
  <table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>
  <script>window.onload=()=>{window.print();}</script>
  </body></html>`);
  win.document.close();
}

function parseCsv(text: string): string[][] {
  // Simple CSV parser (handles quoted fields and commas/newlines inside quotes)
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cur += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { cur += ch; }
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch === '\r') { /* skip */ }
      else { cur += ch; }
    }
  }
  if (cur.length > 0 || row.length > 0) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

function fmtDate(value: string | undefined | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('ar-EG');
}

export function AdminReportsPanel({
  token,
  orders,
  users,
  products,
  currency,
  onReload,
  onToast,
}: {
  token: string;
  orders: OrderRecord[];
  users: AdminUserRecord[];
  products: StoreProduct[];
  currency: string;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importTarget, setImportTarget] = useState<'products' | 'users'>('products');

  const cancelledOrders = useMemo(
    () => orders.filter((o) => o.status === 'cancelled'),
    [orders]
  );
  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'delivered' || o.status === 'completed'),
    [orders]
  );

  const bestProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number; orders: number }>();
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      for (const it of o.items || []) {
        const key = it.productName || `#${it.productId ?? ''}`;
        const prev = map.get(key) || { name: key, qty: 0, revenue: 0, orders: 0 };
        prev.qty += Number(it.quantity || 0);
        prev.revenue += Number(it.subtotal || 0);
        prev.orders += 1;
        map.set(key, prev);
      }
    }
    return [...map.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue).slice(0, 10);
  }, [orders]);

  const customerStats = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; count: number; spent: number; lastOrder: string }>();
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      const key = (o.customerPhone || o.customerName || String(o.userId || o.id)).trim();
      const prev = map.get(key) || { name: o.customerName || 'عميل', phone: o.customerPhone || '—', count: 0, spent: 0, lastOrder: o.createdAt };
      prev.count += 1;
      prev.spent += Number(o.totalAmount || 0);
      if (!prev.lastOrder || new Date(o.createdAt).getTime() > new Date(prev.lastOrder).getTime()) prev.lastOrder = o.createdAt;
      if (o.customerName) prev.name = o.customerName;
      if (o.customerPhone) prev.phone = o.customerPhone;
      map.set(key, prev);
    }
    return [...map.values()];
  }, [orders]);

  const topCustomers = useMemo(
    () => [...customerStats].sort((a, b) => b.spent - a.spent || b.count - a.count).slice(0, 10),
    [customerStats]
  );

  const inactiveCustomers = useMemo(() => {
    const now = Date.now();
    const days30 = 30 * 24 * 60 * 60 * 1000;
    const activePhones = new Set(
      orders
        .filter((o) => now - new Date(o.createdAt).getTime() <= days30)
        .map((o) => (o.customerPhone || '').trim())
        .filter(Boolean)
    );
    // العملاء المسجلون الذين لم يطلبوا خلال آخر 30 يوم
    return users
      .filter((u) => u.role === 'customer')
      .filter((u) => {
        const phone = String(u.phone || '').trim();
        if (phone && activePhones.has(phone)) return false;
        // also check by last order in stats
        const stat = customerStats.find((c) => c.phone === phone || c.name === u.name);
        if (!stat) return true; // never ordered
        return now - new Date(stat.lastOrder).getTime() > days30;
      })
      .map((u) => {
        const stat = customerStats.find((c) => c.phone === (u.phone || '') || c.name === u.name);
        return {
          name: u.name,
          phone: u.phone || '—',
          lastOrder: stat?.lastOrder || null,
          totalOrders: stat?.count || 0,
        };
      })
      .sort((a, b) => {
        const ta = a.lastOrder ? new Date(a.lastOrder).getTime() : 0;
        const tb = b.lastOrder ? new Date(b.lastOrder).getTime() : 0;
        return ta - tb;
      })
      .slice(0, 20);
  }, [users, orders, customerStats]);

  const exportProductsCsv = () => {
    const rows = [
      ['id', 'name', 'price', 'wholesalePrice', 'minWholesaleQty', 'discountValue', 'categoryName', 'unit', 'stock', 'description', 'imageUrl', 'isJuiceSection', 'isFeatured'],
      ...products.map((p) => [
        String(p.id), p.name, String(p.price), String(p.wholesalePrice ?? ''), String(p.minWholesaleQty ?? ''), String(p.discountValue ?? ''), p.categoryName || '', p.unit || '', String(p.stock ?? ''), p.description || '', p.imageUrl || '', p.isJuiceSection ? '1' : '0', p.isFeatured ? '1' : '0',
      ]),
    ];
    downloadBlob(toCsv(rows), 'products.csv', 'text/csv;charset=utf-8;');
    onToast('تم تصدير بيانات المنتجات (Excel/CSV).');
  };

  const exportUsersCsv = () => {
    const rows = [
      ['id', 'name', 'phone', 'storeName', 'governorate', 'center', 'address', 'role', 'isActive', 'createdAt'],
      ...users.map((u) => [
        String(u.id), u.name, u.phone || '', u.storeName || '', u.governorate || '', u.center || '', u.address || '', u.role, u.isActive ? '1' : '0', u.createdAt || '',
      ]),
    ];
    downloadBlob(toCsv(rows), 'users.csv', 'text/csv;charset=utf-8;');
    onToast('تم تصدير بيانات المستخدمين (Excel/CSV).');
  };

  const exportProductsPdf = () => {
    openPrintTable('تقرير بيانات المنتجات', ['المنتج', 'السعر', 'سعر الكرتونة', 'عدد الكرتونة', 'القسم', 'المخزون'], products.map((p) => [p.name, formatCurrency(p.price, currency), p.wholesalePrice ? formatCurrency(Number(p.wholesalePrice), currency) : '—', String(p.minWholesaleQty ?? '—'), p.categoryName || '—', String(p.stock ?? 0)]));
  };

  const exportUsersPdf = () => {
    openPrintTable('تقرير بيانات المستخدمين', ['الاسم', 'الهاتف', 'اسم المحل', 'المحافظة', 'المركز', 'الدور', 'الحالة'], users.map((u) => [u.name, u.phone || '—', u.storeName || '—', u.governorate || '—', u.center || '—', u.role, u.isActive ? 'مفعّل' : 'موقوف']));
  };

  const handleImportProducts = async (file: File) => {
    setImporting(true);
    try {
      const text = await file.text();
      const rows = parseCsv(text);
      if (rows.length < 2) throw new Error('ملف CSV فارغ أو غير صالح.');
      const headers = rows[0].map((h) => h.trim());
      const idx = (name: string) => headers.indexOf(name);
      const nameI = idx('name');
      const priceI = idx('price');
      if (nameI < 0 || priceI < 0) throw new Error('ملف المنتجات يجب أن يحتوي على الأعمدة: name, price (على الأقل).');
      let ok = 0;
      let fail = 0;
      for (const row of rows.slice(1)) {
        const name = String(row[nameI] || '').trim();
        const price = Number(row[priceI]);
        if (!name || !Number.isFinite(price) || price <= 0) { fail++; continue; }
        const body: any = {
          name,
          price,
          wholesalePrice: idx('wholesalePrice') >= 0 && row[idx('wholesalePrice')] ? Number(row[idx('wholesalePrice')]) : null,
          minWholesaleQty: idx('minWholesaleQty') >= 0 && row[idx('minWholesaleQty')] ? Number(row[idx('minWholesaleQty')]) : 12,
          discountValue: idx('discountValue') >= 0 ? String(row[idx('discountValue')] || '') : '',
          categoryName: idx('categoryName') >= 0 ? String(row[idx('categoryName')] || 'عام') : 'عام',
          unit: idx('unit') >= 0 ? String(row[idx('unit')] || 'قطعة') : 'قطعة',
          stock: idx('stock') >= 0 && row[idx('stock')] ? Number(row[idx('stock')]) : 50,
          description: idx('description') >= 0 ? String(row[idx('description')] || '') : '',
          imageUrl: idx('imageUrl') >= 0 ? String(row[idx('imageUrl')] || '/src/assets/images/product_olive_oil_1794832545531.jpg') : '/src/assets/images/product_olive_oil_1794832545531.jpg',
          isJuiceSection: idx('isJuiceSection') >= 0 ? String(row[idx('isJuiceSection')]) === '1' : false,
          isFeatured: idx('isFeatured') >= 0 ? String(row[idx('isFeatured')]) !== '0' : true,
        };
        const res = await fetch('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(body),
        });
        if (res.ok) ok++; else fail++;
      }
      onToast(`تم استيراد المنتجات: ${ok} نجح، ${fail} فشل.`);
      await onReload();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'فشل استيراد ملف المنتجات.');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleImportUsers = async (file: File) => {
    setImporting(true);
    try {
      const text = await file.text();
      const rows = parseCsv(text);
      if (rows.length < 2) throw new Error('ملف CSV فارغ أو غير صالح.');
      const headers = rows[0].map((h) => h.trim());
      const idx = (name: string) => headers.indexOf(name);
      const nameI = idx('name');
      const phoneI = idx('phone');
      if (nameI < 0 || phoneI < 0) throw new Error('ملف المستخدمين يجب أن يحتوي على الأعمدة: name, phone (وكلمة المرور password للمستخدمين الجدد).');
      const usersPayload = rows.slice(1).map((row) => ({
        name: String(row[nameI] || '').trim(),
        phone: String(row[phoneI] || '').trim(),
        storeName: idx('storeName') >= 0 ? String(row[idx('storeName')] || '') : '',
        governorate: idx('governorate') >= 0 ? String(row[idx('governorate')] || '') : '',
        center: idx('center') >= 0 ? String(row[idx('center')] || '') : '',
        address: idx('address') >= 0 ? String(row[idx('address')] || '') : '',
        role: idx('role') >= 0 ? String(row[idx('role')] || 'customer') : 'customer',
        password: idx('password') >= 0 ? String(row[idx('password')] || '') : '',
      })).filter((u) => u.name && u.phone);

      const res = await fetch('/api/admin/users/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ users: usersPayload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'فشل استيراد المستخدمين.');
      onToast(`تم استيراد المستخدمين: ${data.ok ?? 0} نجح، ${data.fail ?? 0} فشل/مكرر.`);
      await onReload();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'فشل استيراد ملف المستخدمين.');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const onImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (importTarget === 'products') await handleImportProducts(file);
    else await handleImportUsers(file);
  };

  const exportOrdersPdf = (title: string, list: OrderRecord[]) => {
    openPrintTable(title, ['رقم الطلب', 'العميل', 'الهاتف', 'تاريخ الطلب', 'الحالة', 'الإجمالي', 'ملاحظات'], list.map((o) => [o.orderNumber, o.customerName, o.customerPhone, fmtDate(o.createdAt), getOrderStatusLabel(o.status), formatCurrency(Number(o.totalAmount), currency), o.notes || '—']));
  };

  return (
    <div className="space-y-6">
      {/* تصدير واستيراد البيانات */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-extrabold text-stone-900">تصدير واستيراد البيانات (Excel / PDF)</h3>
        <p className="text-xs text-stone-500">تصدير بيانات المنتجات أو المستخدمين بصيغة Excel (CSV) أو PDF، واستيراد المنتجات من ملف CSV.</p>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-stone-200 p-4 space-y-3">
            <p className="text-sm font-bold text-stone-900">بيانات المنتجات</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={exportProductsCsv} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-emerald-900 text-white">
                <FileSpreadsheet className="w-4 h-4" /> تصدير Excel
              </button>
              <button type="button" onClick={exportProductsPdf} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-stone-800 text-white">
                <FileText className="w-4 h-4" /> تصدير PDF
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 p-4 space-y-3">
            <p className="text-sm font-bold text-stone-900">بيانات المستخدمين</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={exportUsersCsv} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-emerald-900 text-white">
                <FileSpreadsheet className="w-4 h-4" /> تصدير Excel
              </button>
              <button type="button" onClick={exportUsersPdf} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-stone-800 text-white">
                <FileText className="w-4 h-4" /> تصدير PDF
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
          <p className="text-sm font-bold text-amber-950">استيراد بيانات (Excel/CSV)</p>
          <div className="flex flex-wrap items-center gap-2">
            <select value={importTarget} onChange={(e) => setImportTarget(e.target.value as 'products' | 'users')} className="px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white">
              <option value="products">استيراد منتجات</option>
              <option value="users">استيراد مستخدمين</option>
            </select>
            <label className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg cursor-pointer ${importing ? 'bg-stone-300 text-stone-600' : 'bg-amber-700 text-white hover:bg-amber-800'}`}>
              <Upload className="w-4 h-4" />
              <span>{importing ? 'جارٍ الاستيراد...' : 'اختيار ملف CSV'}</span>
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" disabled={importing} onChange={onImportFile} />
            </label>
          </div>
          <p className="text-[11px] text-amber-900">لاستيراد المنتجات: CSV بالأعمدة name,price,wholesalePrice,minWholesaleQty,discountValue,categoryName,unit,stock,description,imageUrl. لاستيراد المستخدمين: name,phone,password (ويمكن إضافة storeName,governorate,center,address,role). يمكنك التصدير أولاً للحصول على قالب.</p>
        </div>
      </div>

      {/* تقارير الطلبات */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-base font-extrabold text-stone-900">تقارير الطلبات</h3>
            <p className="text-xs text-stone-500 mt-1">الطلبات الملغاة والمنتهية مع التواريخ وتاريخ طلب العميل.</p>
          </div>
          <button type="button" onClick={onReload} className="text-xs font-bold text-emerald-900 hover:underline">تحديث</button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
            <p className="text-xs font-bold text-stone-500">إجمالي الطلبات</p>
            <p className="mt-1 text-2xl font-extrabold font-mono-nums text-stone-900">{orders.length}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
            <p className="text-xs font-bold text-emerald-800">الطلبات المنتهية (تم التوصيل)</p>
            <p className="mt-1 text-2xl font-extrabold font-mono-nums text-emerald-900">{completedOrders.length}</p>
          </div>
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4">
            <p className="text-xs font-bold text-rose-700">الطلبات الملغاة</p>
            <p className="mt-1 text-2xl font-extrabold font-mono-nums text-rose-800">{cancelledOrders.length}</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-stone-900">الطلبات المنتهية ({completedOrders.length})</p>
            <button type="button" onClick={() => exportOrdersPdf('تقرير الطلبات المنتهية', completedOrders)} className="inline-flex items-center gap-1 text-xs font-bold text-stone-700 hover:text-stone-900"><Download className="w-3.5 h-3.5" /> PDF</button>
          </div>
          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-xs sm:text-sm min-w-[720px]">
              <thead className="bg-stone-50 text-stone-700">
                <tr>
                  <th className="text-right px-3 py-2 font-bold">رقم الطلب</th>
                  <th className="text-right px-3 py-2 font-bold">العميل</th>
                  <th className="text-right px-3 py-2 font-bold">الهاتف</th>
                  <th className="text-right px-3 py-2 font-bold">تاريخ طلب العميل</th>
                  <th className="text-right px-3 py-2 font-bold">الحالة</th>
                  <th className="text-right px-3 py-2 font-bold">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {completedOrders.slice(0, 20).map((o) => (
                  <tr key={o.id}>
                    <td className="px-3 py-2 font-mono-nums">{o.orderNumber}</td>
                    <td className="px-3 py-2">{o.customerName}</td>
                    <td className="px-3 py-2 font-mono-nums" dir="ltr">{o.customerPhone}</td>
                    <td className="px-3 py-2">{fmtDate(o.createdAt)}</td>
                    <td className="px-3 py-2">{getOrderStatusLabel(o.status)}</td>
                    <td className="px-3 py-2 font-mono-nums">{formatCurrency(Number(o.totalAmount), currency)}</td>
                  </tr>
                ))}
                {completedOrders.length === 0 && (
                  <tr><td colSpan={6} className="px-3 py-6 text-center text-stone-500">لا توجد طلبات منتهية.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-stone-900">الطلبات الملغاة ({cancelledOrders.length})</p>
            <button type="button" onClick={() => exportOrdersPdf('تقرير الطلبات الملغاة', cancelledOrders)} className="inline-flex items-center gap-1 text-xs font-bold text-stone-700 hover:text-stone-900"><Download className="w-3.5 h-3.5" /> PDF</button>
          </div>
          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-xs sm:text-sm min-w-[720px]">
              <thead className="bg-stone-50 text-stone-700">
                <tr>
                  <th className="text-right px-3 py-2 font-bold">رقم الطلب</th>
                  <th className="text-right px-3 py-2 font-bold">العميل</th>
                  <th className="text-right px-3 py-2 font-bold">الهاتف</th>
                  <th className="text-right px-3 py-2 font-bold">تاريخ طلب العميل</th>
                  <th className="text-right px-3 py-2 font-bold">الحالة</th>
                  <th className="text-right px-3 py-2 font-bold">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {cancelledOrders.slice(0, 20).map((o) => (
                  <tr key={o.id}>
                    <td className="px-3 py-2 font-mono-nums">{o.orderNumber}</td>
                    <td className="px-3 py-2">{o.customerName}</td>
                    <td className="px-3 py-2 font-mono-nums" dir="ltr">{o.customerPhone}</td>
                    <td className="px-3 py-2">{fmtDate(o.createdAt)}</td>
                    <td className="px-3 py-2 text-rose-700 font-semibold">{getOrderStatusLabel(o.status)}</td>
                    <td className="px-3 py-2 font-mono-nums">{formatCurrency(Number(o.totalAmount), currency)}</td>
                  </tr>
                ))}
                {cancelledOrders.length === 0 && (
                  <tr><td colSpan={6} className="px-3 py-6 text-center text-stone-500">لا توجد طلبات ملغاة.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* رؤى العملاء والمنتجات */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <h3 className="text-base font-extrabold text-stone-900">رؤى العملاء والمنتجات</h3>

        <div className="space-y-3">
          <p className="text-sm font-bold text-stone-900">المنتجات الأكثر مبيعاً</p>
          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-xs sm:text-sm min-w-[560px]">
              <thead className="bg-stone-50 text-stone-700">
                <tr>
                  <th className="text-right px-3 py-2 font-bold">المنتج</th>
                  <th className="text-right px-3 py-2 font-bold">الكمية المباعة</th>
                  <th className="text-right px-3 py-2 font-bold">عدد الطلبات</th>
                  <th className="text-right px-3 py-2 font-bold">الإيراد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {bestProducts.map((p) => (
                  <tr key={p.name}>
                    <td className="px-3 py-2 font-semibold text-stone-900">{p.name}</td>
                    <td className="px-3 py-2 font-mono-nums">{p.qty}</td>
                    <td className="px-3 py-2 font-mono-nums">{p.orders}</td>
                    <td className="px-3 py-2 font-mono-nums">{formatCurrency(p.revenue, currency)}</td>
                  </tr>
                ))}
                {bestProducts.length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-stone-500">لا توجد بيانات مبيعات بعد.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-bold text-stone-900">العملاء الأكثر شراءً</p>
          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-xs sm:text-sm min-w-[560px]">
              <thead className="bg-stone-50 text-stone-700">
                <tr>
                  <th className="text-right px-3 py-2 font-bold">العميل</th>
                  <th className="text-right px-3 py-2 font-bold">الهاتف</th>
                  <th className="text-right px-3 py-2 font-bold">عدد الطلبات</th>
                  <th className="text-right px-3 py-2 font-bold">إجمالي الشراء</th>
                  <th className="text-right px-3 py-2 font-bold">آخر طلب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {topCustomers.map((c) => (
                  <tr key={`${c.phone}-${c.name}`}>
                    <td className="px-3 py-2 font-semibold text-stone-900">{c.name}</td>
                    <td className="px-3 py-2 font-mono-nums" dir="ltr">{c.phone}</td>
                    <td className="px-3 py-2 font-mono-nums">{c.count}</td>
                    <td className="px-3 py-2 font-mono-nums">{formatCurrency(c.spent, currency)}</td>
                    <td className="px-3 py-2">{fmtDate(c.lastOrder)}</td>
                  </tr>
                ))}
                {topCustomers.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-stone-500">لا توجد بيانات عملاء بعد.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-bold text-stone-900">العملاء الخاملون (لم يطلبوا خلال 30 يوم أو بدون طلبات)</p>
          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-xs sm:text-sm min-w-[560px]">
              <thead className="bg-stone-50 text-stone-700">
                <tr>
                  <th className="text-right px-3 py-2 font-bold">العميل</th>
                  <th className="text-right px-3 py-2 font-bold">الهاتف</th>
                  <th className="text-right px-3 py-2 font-bold">عدد الطلبات</th>
                  <th className="text-right px-3 py-2 font-bold">آخر طلب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {inactiveCustomers.map((c) => (
                  <tr key={`${c.phone}-${c.name}`}>
                    <td className="px-3 py-2 font-semibold text-stone-900">{c.name}</td>
                    <td className="px-3 py-2 font-mono-nums" dir="ltr">{c.phone}</td>
                    <td className="px-3 py-2 font-mono-nums">{c.totalOrders}</td>
                    <td className="px-3 py-2">{c.lastOrder ? fmtDate(c.lastOrder) : 'لم يطلب بعد'}</td>
                  </tr>
                ))}
                {inactiveCustomers.length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-stone-500">لا يوجد عملاء خاملون حالياً.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
