/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, 
  TrendingUp, 
  TrendingDown, 
  FileText, 
  LogOut, 
  Plus, 
  Trash2, 
  Edit2, 
  Search, 
  Download,
  Filter,
  User,
  ChevronRight,
  Menu,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  Calendar,
  ChevronLeft,
  ChevronDown,
  ClipboardList,
  FileDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Chart as ChartJS, 
  CategoryScale, 
  LinearScale, 
  PointElement, 
  LineElement, 
  BarElement, 
  ArcElement, 
  Title, 
  Tooltip, 
  Legend, 
  Filler 
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { 
  format, 
  subMonths, 
  subWeeks,
  subYears,
  startOfDay,
  endOfDay,
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth, 
  startOfYear,
  endOfYear,
  isWithinInterval, 
  parseISO,
  isAfter,
  isBefore
} from 'date-fns';
import { id } from 'date-fns/locale';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy,
  serverTimestamp 
} from 'firebase/firestore';
import { db } from './firebase';

// --- Utilities ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

// --- Types ---
type UserRole = 'admin' | 'viewer';

interface UserAccount {
  username: string;
  role: UserRole;
  name: string;
}

enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE'
}

interface Transaction {
  id: string;
  date: string;
  category: string;
  amount: number;
  description: string;
  type: TransactionType;
}

// --- Constants ---
const INCOME_CATEGORIES = [
  'Penjualan Telur',
  'Modal'
];

const EXPENSE_CATEGORIES = [
  'Pembelian Bibit Ayam',
  'Pakan Ternak',
  'Obat & Vaksin',
  'Listrik & Air',
  'Perawatan Kandang',
  'Lainnya'
];

const STORAGE_KEYS = {
  AUTH: 'poultry_auth_v2'
};

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: 'guest', // Using simple auth for now
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Dummy Data ---
const generateDummyData = (): Transaction[] => {
  return [];
};

// --- Chart Setup ---
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// --- Components ---

const Sidebar = ({ activeTab, setActiveTab, user, onLogout, onOpenLogin }: { 
  activeTab: string, 
  setActiveTab: (tab: string) => void, 
  user: UserAccount | null, 
  onLogout: () => void,
  onOpenLogin: () => void
}) => {
  const menuItems = [
    { id: 'reports', label: 'Laporan', icon: FileText },
    { id: 'recap', label: 'Rekap Keuangan', icon: ClipboardList },
    { id: 'inflow', label: 'Pemasukan', icon: TrendingUp },
    { id: 'outflow', label: 'Pengeluaran', icon: TrendingDown },
    { id: 'dashboard', label: 'Curva', icon: LayoutDashboard },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-60 bg-primary text-white h-screen fixed left-0 top-0 z-40 transition-all">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center">
              <TrendingUp className="text-white w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold tracking-tight">Elba Farm <span className="text-emerald-300">Finance</span></h1>
          </div>
          
          <nav className="space-y-1">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group",
                  activeTab === item.id 
                    ? "bg-secondary text-white shadow-sm" 
                    : "text-white/60 hover:bg-white/10 hover:text-white"
                )}
              >
                <item.icon className="w-5 h-5" />
                <span className="font-medium text-sm">{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-6 border-t border-white/10">
          {user ? (
            <>
              <div className="flex items-center gap-3 mb-4 px-2">
                <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center border border-white/20">
                  <User className="w-4 h-4 text-white" />
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-bold truncate leading-none mb-1">{user.name}</p>
                  <p className="text-[10px] text-white/50 uppercase tracking-wider">{user.role}</p>
                </div>
              </div>
              <button 
                onClick={onLogout}
                className="w-full flex items-center gap-3 px-4 py-2 text-white/70 hover:bg-red-500/20 hover:text-red-100 rounded-lg transition-colors text-sm font-bold"
              >
                <LogOut className="w-4 h-4" />
                Keluar
              </button>
            </>
          ) : (
            <p className="text-[10px] text-white/40 uppercase tracking-widest text-center py-4">Mode Tamu</p>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex items-center justify-around p-2 z-50">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "flex flex-col items-center gap-1 p-2 transition-colors",
              activeTab === item.id ? "text-primary" : "text-slate-400"
            )}
          >
            <item.icon className="w-5 h-5" />
            <span className="text-[10px] font-bold">{item.label}</span>
          </button>
        ))}
        {user ? (
          <button onClick={onLogout} className="flex flex-col items-center gap-1 p-2 text-red-500">
            <LogOut className="w-5 h-5" />
            <span className="text-[10px] font-bold">Keluar</span>
          </button>
        ) : (
          <button onClick={onOpenLogin} className="flex flex-col items-center gap-1 p-2 text-primary">
            <User className="w-5 h-5" />
            <span className="text-[10px] font-bold">Masuk</span>
          </button>
        )}
      </nav>
    </>
  );
};

// --- Login Page ---
const LoginModal = ({ isOpen, onClose, onLogin }: { isOpen: boolean, onClose: () => void, onLogin: (user: UserAccount) => void }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username === 'anwar' && password === 'anwar123') {
      onLogin({ username: 'anwar', role: 'admin', name: 'Anwar' });
      onClose();
    } else if (username === 'viewer' && password === 'viewer123') {
      onLogin({ username: 'viewer', role: 'viewer', name: 'Guest Viewer' });
      onClose();
    } else {
      setError('Username atau password salah.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 border border-slate-200 relative"
      >
        <button 
          onClick={onClose}
          className="absolute right-4 top-4 p-2 text-slate-400 hover:text-slate-600 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-primary/20">
            <TrendingUp className="text-white w-10 h-10" />
          </div>
          <h1 className="text-2xl font-bold text-primary">Elba Farm Finance</h1>
          <p className="text-slate-500 text-sm mt-1">Masuk untuk mengelola data</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Username</label>
            <input 
              type="text" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 rounded-xl outline-none transition-all text-sm"
              placeholder="anwar / viewer"
              required
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 rounded-xl outline-none transition-all text-sm"
              placeholder="••••••••"
              required
            />
          </div>
          {error && (
            <motion.p 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-rose-500 text-xs font-bold text-center"
            >
              {error}
            </motion.p>
          )}
          <button 
            type="submit"
            className="w-full py-4 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-lg shadow-primary/20 transition-all hover:shadow-xl"
          >
            Masuk Sekarang
          </button>
        </form>
      </motion.div>
    </div>
  );
};

// --- Page Components ---

const SpecialRecap = ({ transactions }: { transactions: Transaction[] }) => {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [recapMonth, setRecapMonth] = useState<number | 'all'>('all');
  const [recapYear, setRecapYear] = useState<number>(new Date().getFullYear());

  const monthsList = useMemo(() => [
    { value: 'all', label: 'Semua Bulan' },
    { value: 0, label: 'Januari' },
    { value: 1, label: 'Februari' },
    { value: 2, label: 'Maret' },
    { value: 3, label: 'April' },
    { value: 4, label: 'Mei' },
    { value: 5, label: 'Juni' },
    { value: 6, label: 'Juli' },
    { value: 7, label: 'Agustus' },
    { value: 8, label: 'September' },
    { value: 9, label: 'Oktober' },
    { value: 10, label: 'November' },
    { value: 11, label: 'Desember' },
  ], []);

  useEffect(() => {
    setRecapMonth('all');
  }, [selectedCategory]);

  const filteredRecapTransactions = useMemo(() => {
    if (!selectedCategory) return [];
    return transactions
      .filter(t => {
        if (t.category !== selectedCategory) return false;
        if (recapMonth !== 'all') {
          const td = parseISO(t.date);
          return td.getMonth() === recapMonth && td.getFullYear() === recapYear;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, selectedCategory, recapMonth, recapYear]);

  const totalFilteredAmount = useMemo(() => {
    return filteredRecapTransactions.reduce((sum, t) => sum + t.amount, 0);
  }, [filteredRecapTransactions]);

  const recapData = useMemo(() => {
    // Penjualan Telur (Income)
    const eggSales = transactions.filter(t => t.category === 'Penjualan Telur' && t.type === TransactionType.INCOME);
    const totalEggSales = eggSales.reduce((sum, t) => sum + t.amount, 0);

    // Pakan Ternak (Expense)
    const feedExpenses = transactions.filter(t => t.category === 'Pakan Ternak' && t.type === TransactionType.EXPENSE);
    const totalFeedExpenses = feedExpenses.reduce((sum, t) => sum + t.amount, 0);

    // Bibit Ayam (Expense)
    const chickExpenses = transactions.filter(t => t.category === 'Pembelian Bibit Ayam' && t.type === TransactionType.EXPENSE);
    const totalChickExpenses = chickExpenses.reduce((sum, t) => sum + t.amount, 0);

    // Modal (Income)
    const modalIncome = transactions.filter(t => t.category === 'Modal' && t.type === TransactionType.INCOME);
    const totalModal = modalIncome.reduce((sum, t) => sum + t.amount, 0);

    // Get monthly trends for these specific categories
    const months = [];
    const eggData = [];
    const feedData = [];
    const chickData = [];
    const modalData = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = subMonths(now, i);
      months.push(format(d, 'MMM yy'));
      
      const mTransactions = transactions.filter(t => {
        const td = parseISO(t.date);
        return td.getMonth() === d.getMonth() && td.getFullYear() === d.getFullYear();
      });

      eggData.push(mTransactions.filter(t => t.category === 'Penjualan Telur').reduce((s, t) => s + t.amount, 0));
      feedData.push(mTransactions.filter(t => t.category === 'Pakan Ternak').reduce((s, t) => s + t.amount, 0));
      chickData.push(mTransactions.filter(t => t.category === 'Pembelian Bibit Ayam').reduce((s, t) => s + t.amount, 0));
      modalData.push(mTransactions.filter(t => t.category === 'Modal').reduce((s, t) => s + t.amount, 0));
    }

    return {
      totalEggSales,
      totalFeedExpenses,
      totalChickExpenses,
      totalModal,
      eggSalesCount: eggSales.length,
      feedCount: feedExpenses.length,
      chickCount: chickExpenses.length,
      modalCount: modalIncome.length,
      trends: { months, eggData, feedData, chickData, modalData }
    };
  }, [transactions]);

  if (selectedCategory) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setSelectedCategory(null)}
              className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm group"
            >
              <ChevronLeft className="w-5 h-5 text-slate-600 group-hover:-translate-x-0.5 transition-transform" />
            </button>
            <div>
              <h2 className="text-xl font-bold text-slate-800">Laporan {selectedCategory}</h2>
              <p className="text-slate-500 text-xs font-medium">
                {recapMonth === 'all' 
                  ? 'Berdasarkan seluruh riwayat transaksi' 
                  : `Berdasarkan data bulan ${monthsList.find(m => m.value === recapMonth)?.label} ${recapYear}`
                }
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={recapMonth}
              onChange={(e) => setRecapMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-4 focus:ring-primary/5 transition-all cursor-pointer text-slate-700 shadow-sm"
            >
              {monthsList.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={recapYear}
              onChange={(e) => setRecapYear(Number(e.target.value))}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-4 focus:ring-primary/5 transition-all cursor-pointer text-slate-700 shadow-sm"
            >
              {Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 3 + i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Stats Summary Panel for Filtered View */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Transaksi ({recapMonth === 'all' ? 'Semua' : monthsList.find(m => m.value === recapMonth)?.label})</p>
              <h3 className="text-xl font-bold text-slate-800 mt-1">{filteredRecapTransactions.length} Transaksi</h3>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
              <ClipboardList className="w-5 h-5 text-slate-500" />
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Nominal ({recapMonth === 'all' ? 'Semua' : monthsList.find(m => m.value === recapMonth)?.label})</p>
              <h3 className={cn(
                "text-xl font-bold mt-1",
                selectedCategory === 'Penjualan Telur' || selectedCategory === 'Modal' ? "text-emerald-600" : "text-rose-600"
              )}>
                {formatRupiah(totalFilteredAmount)}
              </h3>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
              <Wallet className="w-5 h-5 text-slate-500" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tanggal</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Keterangan</th>
                  <th className="px-6 py-4 text-right text-[10px] font-bold text-slate-400 uppercase tracking-widest">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecapTransactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <span className="text-sm font-bold text-slate-700">{format(parseISO(t.date), 'dd MMMM yyyy', { locale: id })}</span>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-slate-600 font-medium">{t.description || '-'}</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className={cn(
                        "text-sm font-black",
                        t.type === TransactionType.INCOME ? "text-emerald-600" : "text-rose-600"
                      )}>
                        {t.type === TransactionType.INCOME ? '+' : '-'} {formatRupiah(t.amount)}
                      </span>
                    </td>
                  </tr>
                ))}
                {filteredRecapTransactions.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center gap-2 opacity-20">
                        <FileText className="w-12 h-12" />
                        <p className="text-sm font-bold uppercase tracking-widest">Tidak ada data</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-bold text-slate-800">Rekap Khusus Keuangan</h2>
        <p className="text-slate-500 text-xs font-medium">Ringkasan cepat untuk operasional utama peternakan (Klik kartu untuk detail)</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Egg Sales Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => setSelectedCategory('Penjualan Telur')}
          className="bg-white p-6 rounded-2xl border border-emerald-100 shadow-sm relative overflow-hidden group cursor-pointer hover:border-emerald-300 hover:shadow-md transition-all"
        >
          <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <TrendingUp className="w-24 h-24 text-emerald-600" />
          </div>
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-emerald-50 rounded-lg">
              <ArrowUpRight className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest text-[9px]">Penjualan Telur</span>
          </div>
          <div className="flex flex-col gap-1">
            <h4 className="text-2xl font-extrabold text-slate-900">{formatRupiah(recapData.totalEggSales)}</h4>
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-tighter bg-emerald-50 self-start px-2 py-0.5 rounded-full">
                {recapData.eggSalesCount} Transaksi
              </p>
              <ChevronDown className="w-3 h-3 text-emerald-300 -rotate-90" />
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-50">
            <p className="text-[10px] text-slate-400 font-medium">Klik untuk laporan lengkap</p>
          </div>
        </motion.div>

        {/* Feed Expense Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          onClick={() => setSelectedCategory('Pakan Ternak')}
          className="bg-white p-6 rounded-2xl border border-rose-100 shadow-sm relative overflow-hidden group cursor-pointer hover:border-rose-300 hover:shadow-md transition-all"
        >
          <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <TrendingDown className="w-24 h-24 text-rose-600" />
          </div>
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-rose-50 rounded-lg">
              <ArrowDownRight className="w-5 h-5 text-rose-600" />
            </div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest text-[9px]">Pakan Ternak</span>
          </div>
          <div className="flex flex-col gap-1">
            <h4 className="text-2xl font-extrabold text-slate-900">{formatRupiah(recapData.totalFeedExpenses)}</h4>
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-bold text-rose-600 uppercase tracking-tighter bg-rose-50 self-start px-2 py-0.5 rounded-full">
                {recapData.feedCount} Transaksi
              </p>
              <ChevronDown className="w-3 h-3 text-rose-300 -rotate-90" />
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-50">
            <p className="text-[10px] text-slate-400 font-medium">Klik untuk laporan lengkap</p>
          </div>
        </motion.div>

        {/* Chick Purchase Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          onClick={() => setSelectedCategory('Pembelian Bibit Ayam')}
          className="bg-white p-6 rounded-2xl border border-amber-100 shadow-sm relative overflow-hidden group cursor-pointer hover:border-amber-300 hover:shadow-md transition-all"
        >
          <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <Plus className="w-24 h-24 text-amber-600" />
          </div>
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-amber-50 rounded-lg">
              <TrendingDown className="w-5 h-5 text-amber-600" />
            </div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest text-[9px]">Bibit Ayam</span>
          </div>
          <div className="flex flex-col gap-1">
            <h4 className="text-2xl font-extrabold text-slate-900">{formatRupiah(recapData.totalChickExpenses)}</h4>
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-bold text-amber-600 uppercase tracking-tighter bg-amber-50 self-start px-2 py-0.5 rounded-full">
                {recapData.chickCount} Transaksi
              </p>
              <ChevronDown className="w-3 h-3 text-amber-300 -rotate-90" />
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-50">
            <p className="text-[10px] text-slate-400 font-medium">Klik untuk laporan lengkap</p>
          </div>
        </motion.div>

        {/* Modal Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          onClick={() => setSelectedCategory('Modal')}
          className="bg-white p-6 rounded-2xl border border-blue-100 shadow-sm relative overflow-hidden group cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
        >
          <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <Wallet className="w-24 h-24 text-blue-600" />
          </div>
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-blue-50 rounded-lg">
              <TrendingUp className="w-5 h-5 text-blue-600" />
            </div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest text-[9px]">Modal (Investasi)</span>
          </div>
          <div className="flex flex-col gap-1">
            <h4 className="text-2xl font-extrabold text-slate-900">{formatRupiah(recapData.totalModal)}</h4>
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-bold text-blue-600 uppercase tracking-tighter bg-blue-50 self-start px-2 py-0.5 rounded-full">
                {recapData.modalCount} Transaksi
              </p>
              <ChevronDown className="w-3 h-3 text-blue-300 -rotate-90" />
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-50">
            <p className="text-[10px] text-slate-400 font-medium">Klik untuk laporan lengkap</p>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="text-sm font-bold text-primary uppercase mb-6 tracking-tight">Tren Perbandingan Operasional</h3>
          <div className="h-[250px]">
            <Line 
              data={{
                labels: recapData.trends.months,
                datasets: [
                  {
                    label: 'Penjualan Telur',
                    data: recapData.trends.eggData,
                    borderColor: '#10b981',
                    borderWidth: 3,
                    tension: 0.4,
                    pointRadius: 2,
                  },
                  {
                    label: 'Biaya Pakan',
                    data: recapData.trends.feedData,
                    borderColor: '#f43f5e',
                    borderWidth: 3,
                    tension: 0.4,
                    pointRadius: 2,
                    borderDash: [5, 5]
                  },
                  {
                    label: 'Bibit Ayam',
                    data: recapData.trends.chickData,
                    borderColor: '#f59e0b',
                    borderWidth: 3,
                    tension: 0.4,
                    pointRadius: 2,
                    borderDash: [2, 2]
                  }
                ]
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10, weight: 'bold' } } } },
                scales: { 
                  y: { beginAtZero: true, ticks: { font: { size: 9 }, callback: (v) => formatRupiah(Number(v)).split(',')[0] } },
                  x: { ticks: { font: { size: 9 } } }
                }
              }}
            />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <h3 className="text-sm font-bold text-primary uppercase mb-4 tracking-tight">Rasio Laba/Rugi Pakan vs Telur</h3>
          <div className="flex-1 flex flex-col items-center justify-center gap-6">
             <div className="text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Efficiency Ratio</span>
                <span className={cn(
                  "text-3xl font-black",
                  recapData.totalEggSales > recapData.totalFeedExpenses ? "text-emerald-600" : "text-rose-600"
                )}>
                  {recapData.totalFeedExpenses > 0 
                    ? ((recapData.totalEggSales / recapData.totalFeedExpenses) * 100).toFixed(1)
                    : '100'
                  }%
                </span>
             </div>
             <div className="w-full space-y-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold uppercase text-slate-500">
                    <span>Penjualan</span>
                    <span>{formatRupiah(recapData.totalEggSales)}</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold uppercase text-slate-500">
                    <span>Pakan</span>
                    <span>{formatRupiah(recapData.totalFeedExpenses)}</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-500 rounded-full" style={{ width: `${Math.min(100, (recapData.totalFeedExpenses/recapData.totalEggSales)*100)}%` }}></div>
                  </div>
                </div>
             </div>
             <p className="text-[10px] text-center text-slate-400 italic">
               Jika rasio di atas 100%, penjualan telur berhasil menutupi biaya pakan.
             </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const Dashboard = ({ transactions }: { transactions: Transaction[] }) => {
  const now = new Date();
  const [filterType, setFilterType] = useState<'all' | 'monthly' | 'yearly' | 'custom'>('all');
  const [customStart, setCustomStart] = useState(format(startOfMonth(now), 'yyyy-MM-dd'));
  const [customEnd, setCustomEnd] = useState(format(now, 'yyyy-MM-dd'));

  const monthsList = useMemo(() => [
    { value: 0, label: 'Januari' },
    { value: 1, label: 'Februari' },
    { value: 2, label: 'Maret' },
    { value: 3, label: 'April' },
    { value: 4, label: 'Mei' },
    { value: 5, label: 'Juni' },
    { value: 6, label: 'Juli' },
    { value: 7, label: 'Agustus' },
    { value: 8, label: 'September' },
    { value: 9, label: 'Oktober' },
    { value: 10, label: 'November' },
    { value: 11, label: 'Desember' },
  ], []);

  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  const filteredTransactions = useMemo(() => {
    if (filterType === 'all') return transactions;
    
    return transactions.filter(t => {
      const d = parseISO(t.date);
      switch (filterType) {
        case 'monthly':
          {
            const targetMonthDate = new Date(selectedYear, selectedMonth, 1);
            return isWithinInterval(d, { 
              start: startOfMonth(targetMonthDate), 
              end: endOfMonth(targetMonthDate) 
            });
          }
        case 'yearly':
          {
            const targetYearDate = new Date(selectedYear, 0, 1);
            return isWithinInterval(d, { 
              start: startOfYear(targetYearDate), 
              end: endOfYear(targetYearDate) 
            });
          }
        case 'custom':
          try {
            const start = startOfDay(parseISO(customStart));
            const end = endOfDay(parseISO(customEnd));
            return isWithinInterval(d, { start, end });
          } catch {
            return true;
          }
        default:
          return true;
      }
    });
  }, [transactions, filterType, customStart, customEnd, selectedMonth, selectedYear]);

  const stats = useMemo(() => {
    const income = filteredTransactions
      .filter(t => t.type === TransactionType.INCOME)
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = filteredTransactions
      .filter(t => t.type === TransactionType.EXPENSE)
      .reduce((sum, t) => sum + t.amount, 0);
    return {
      income,
      expense,
      balance: income - expense,
      count: filteredTransactions.length
    };
  }, [filteredTransactions]);

  // Chart Data preparation
  const monthlyData = useMemo(() => {
    const labels = [];
    const incomeData = [];
    const expenseData = [];
    
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(now, i);
      const label = format(d, 'MMM yyyy');
      labels.push(label);
      
      const mTransactions = transactions.filter(t => {
        const td = parseISO(t.date);
        return td.getMonth() === d.getMonth() && td.getFullYear() === d.getFullYear();
      });
      
      const inc = mTransactions.filter(t => t.type === TransactionType.INCOME).reduce((s, t) => s + t.amount, 0);
      const exp = mTransactions.filter(t => t.type === TransactionType.EXPENSE).reduce((s, t) => s + t.amount, 0);
      
      incomeData.push(inc);
      expenseData.push(exp);
    }
    
    return { labels, incomeData, expenseData };
  }, [transactions]);

  const expenseBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    const filteredExpenses = filteredTransactions.filter(t => t.type === TransactionType.EXPENSE);
    
    filteredExpenses.forEach(t => {
      counts[t.category] = (counts[t.category] || 0) + t.amount;
    });

    return {
      labels: Object.keys(counts),
      datasets: [{
        data: Object.values(counts),
        backgroundColor: [
          '#10b981', '#3b82f6', '#f59e0b', '#ef4444', 
          '#8b5cf6', '#ec4899', '#06b6d4', '#4b5563'
        ],
        borderWidth: 0,
      }]
    };
  }, [filteredTransactions]);

  const summaryChartData = useMemo(() => {
    return {
      labels: ['Pemasukan', 'Pengeluaran'],
      datasets: [{
        data: [stats.income, stats.expense],
        backgroundColor: ['#16a34a', '#dc2626'], // Green for income, Red for expense
        borderWidth: 0,
      }]
    };
  }, [stats]);

  const filterLabel = useMemo(() => {
    switch(filterType) {
      case 'all': return 'Semua Waktu';
      case 'monthly': return `Bulan ${monthsList[selectedMonth].label} ${selectedYear}`;
      case 'yearly': return `Tahun ${selectedYear}`;
      case 'custom': return `${format(parseISO(customStart), 'dd/MM')} - ${format(parseISO(customEnd), 'dd/MM')}`;
    }
  }, [filterType, customStart, customEnd, selectedMonth, selectedYear, monthsList]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Curva Keuangan</h2>
          <p className="text-slate-500 text-xs">Selamat datang kembali, Manajer Kandang</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'monthly', label: 'Bulanan' },
              { id: 'yearly', label: 'Tahunan' },
              { id: 'custom', label: 'Kustom' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilterType(f.id as any)}
                className={cn(
                  "px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all",
                  filterType === f.id 
                    ? "bg-white text-primary shadow-sm" 
                    : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <AnimatePresence>
            {filterType === 'monthly' && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex items-center gap-2 animate-none"
              >
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:border-primary transition-all cursor-pointer text-slate-700 font-bold"
                >
                  {monthsList.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:border-primary transition-all cursor-pointer text-slate-700 font-bold"
                >
                  {Array.from({ length: 11 }, (_, i) => now.getFullYear() - 5 + i).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </motion.div>
            )}

            {filterType === 'yearly' && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex items-center gap-2 animate-none"
              >
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:border-primary transition-all cursor-pointer text-slate-700 font-bold"
                >
                  {Array.from({ length: 11 }, (_, i) => now.getFullYear() - 5 + i).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </motion.div>
            )}

            {filterType === 'custom' && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex items-center gap-2"
              >
                <input 
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:border-primary transition-all text-slate-700"
                />
                <span className="text-slate-400 text-[10px] font-bold">sampai</span>
                <input 
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:border-primary transition-all text-slate-700"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Total Pemasukan', value: stats.income, icon: ArrowUpRight, color: 'text-emerald-600', bg: 'bg-white', border: 'border-slate-200' },
          { label: 'Total Pengeluaran', value: stats.expense, icon: ArrowDownRight, color: 'text-rose-600', bg: 'bg-white', border: 'border-slate-200' },
          { label: 'Saldo Kas', value: stats.balance, icon: Wallet, color: 'text-slate-700', bg: 'bg-white', border: 'border-slate-200' },
        ].map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className={cn("p-5 rounded-xl border flex flex-col gap-1 shadow-sm relative overflow-hidden group", stat.bg, stat.border)}
          >
            <div className="absolute top-0 right-0 p-2 opacity-[0.03] group-hover:opacity-[0.07] transition-opacity">
               <stat.icon className="w-16 h-16" />
            </div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{stat.label} ({filterLabel})</span>
              <stat.icon className={cn("w-4 h-4", stat.color)} />
            </div>
            <p className={cn("text-xl font-extrabold truncate text-slate-900")}>
              {formatRupiah(Number(stat.value))}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-bold text-primary uppercase tracking-tight">Tren Pemasukan vs Pengeluaran</h3>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">6 Bulan Terakhir</span>
          </div>
          <div className="h-[280px]">
            <Line 
              data={{
                labels: monthlyData.labels,
                datasets: [
                  {
                    label: 'Pemasukan',
                    data: monthlyData.incomeData,
                    borderColor: '#16a34a',
                    backgroundColor: 'rgba(22, 163, 74, 0.05)',
                    fill: true,
                    borderWidth: 3,
                    pointBackgroundColor: '#16a34a',
                    tension: 0.4,
                  },
                  {
                    label: 'Pengeluaran',
                    data: monthlyData.expenseData,
                    borderColor: '#dc2626',
                    backgroundColor: 'rgba(220, 38, 38, 0.05)',
                    fill: true,
                    borderWidth: 3,
                    pointBackgroundColor: '#dc2626',
                    tension: 0.4,
                  }
                ]
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' as const, labels: { boxWidth: 10, font: { size: 10, weight: 'bold' } } } },
                scales: { 
                  y: { grid: { color: '#f1f5f9' }, beginAtZero: true, ticks: { font: { size: 9 }, callback: (v) => formatRupiah(Number(v)).split(',')[0] } },
                  x: { grid: { display: false }, ticks: { font: { size: 9 } } }
                }
              }}
            />
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-sm font-bold text-primary mb-6 uppercase tracking-tight">Perbandingan ({filterLabel})</h3>
          <div className="h-[280px] flex items-center justify-center relative">
            {stats.income > 0 || stats.expense > 0 ? (
              <>
                <Doughnut 
                  data={summaryChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '75%',
                    plugins: { 
                      legend: { 
                        position: 'bottom' as const,
                        labels: {
                          boxWidth: 8,
                          font: { size: 10, weight: 'bold' },
                          usePointStyle: true,
                        }
                      } 
                    }
                  }}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none mb-8 text-center px-4">
                  <span className="text-[9px] font-bold text-slate-400 uppercase leading-tight">Ringkasan</span>
                  <span className="text-sm font-extrabold text-primary truncate w-full">{filterLabel}</span>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-300">
                <TrendingDown className="w-12 h-12 opacity-20" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-center">Tidak ada data di<br/>periode ini</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const TransactionManager = ({ 
  type, 
  transactions, 
  onAdd, 
  onDelete, 
  onUpdate, 
  canEdit 
}: { 
  type: TransactionType, 
  transactions: Transaction[], 
  onAdd: (t: Omit<Transaction, 'id'>) => void,
  onDelete: (id: string) => void,
  onUpdate: (t: Transaction) => void,
  canEdit: boolean
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Form State
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');

  // Filtering
  const monthsList = useMemo(() => [
    { value: 0, label: 'Januari' },
    { value: 1, label: 'Februari' },
    { value: 2, label: 'Maret' },
    { value: 3, label: 'April' },
    { value: 4, label: 'Mei' },
    { value: 5, label: 'Juni' },
    { value: 6, label: 'Juli' },
    { value: 7, label: 'Agustus' },
    { value: 8, label: 'September' },
    { value: 9, label: 'Oktober' },
    { value: 10, label: 'November' },
    { value: 11, label: 'Desember' },
  ], []);

  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  
  const categories = type === TransactionType.INCOME ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const filteredTransactions = transactions
    .filter(t => {
      if (t.type !== type) return false;
      const d = parseISO(t.date);
      return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const total = filteredTransactions.reduce((sum, t) => sum + t.amount, 0);

  const resetForm = () => {
    setDate(format(new Date(), 'yyyy-MM-dd'));
    setCategory('');
    setAmount('');
    setDescription('');
    setEditingId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      date,
      category,
      amount: Number(amount),
      description,
      type
    };

    if (editingId) {
      onUpdate({ ...data, id: editingId });
    } else {
      onAdd(data);
    }
    setIsModalOpen(false);
    resetForm();
  };

  const handleEdit = (t: Transaction) => {
    setEditingId(t.id);
    setDate(t.date);
    setCategory(t.category);
    setAmount(t.amount.toString());
    setDescription(t.description);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            {type === TransactionType.INCOME ? 'Manajemen Pemasukan' : 'Manajemen Pengeluaran'}
          </h2>
          <p className="text-slate-500 text-xs">Total rincian transaksi dalam filter ini</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-1">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="px-2 py-1.5 bg-white border border-slate-200 rounded text-[10px] font-bold outline-none focus:border-primary transition-all cursor-pointer text-slate-700"
            >
              {monthsList.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-2 py-1.5 bg-white border border-slate-200 rounded text-[10px] font-bold outline-none focus:border-primary transition-all cursor-pointer text-slate-700"
            >
              {Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 5 + i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          {canEdit && (
            <button 
              onClick={() => { resetForm(); setIsModalOpen(true); }}
              className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg font-bold transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Tambah</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
              <tr>
                <th className="px-6 py-4 font-bold uppercase tracking-wider text-[10px]">No</th>
                <th className="px-6 py-4 font-bold uppercase tracking-wider text-[10px]">Tanggal</th>
                <th className="px-6 py-4 font-bold uppercase tracking-wider text-[10px]">Kategori</th>
                <th className="px-6 py-4 font-bold uppercase tracking-wider text-[10px]">Deskripsi</th>
                <th className="px-6 py-4 font-bold uppercase tracking-wider text-[10px]">Total</th>
                {canEdit && <th className="px-6 py-4 font-bold uppercase tracking-wider text-[10px] text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredTransactions.length > 0 ? (
                filteredTransactions.map((t, i) => (
                  <tr key={t.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-4 text-slate-400 font-mono text-xs">{i + 1}</td>
                    <td className="px-6 py-4 font-bold text-slate-700 whitespace-nowrap">{format(parseISO(t.date), 'dd MMM yyyy')}</td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "px-2 py-1 rounded text-[10px] font-bold uppercase tracking-tight",
                        type === TransactionType.INCOME ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                      )}>
                        {t.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-500 max-w-[240px] truncate-2-lines">{t.description || '-'}</td>
                    <td className={cn("px-6 py-4 font-bold text-base", type === TransactionType.INCOME ? 'text-emerald-700' : 'text-rose-700')}>
                      {formatRupiah(t.amount)}
                    </td>
                    {canEdit && (
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => handleEdit(t)}
                            className="p-2 text-slate-400 hover:text-primary hover:bg-primary-light rounded-lg transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => { if(confirm('Hapus transaksi?')) onDelete(t.id); }}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={canEdit ? 6 : 5} className="px-6 py-16 text-center text-slate-400 font-medium italic">
                    Belum ada catatan transaksi pada periode ini
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/20 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border border-emerald-100"
            >
              <div className="bg-emerald-600 p-6 flex items-center justify-between">
                <h3 className="text-white font-bold text-lg">
                  {editingId ? 'Edit' : 'Tambah'} {type === TransactionType.INCOME ? 'Pemasukan' : 'Pengeluaran'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="text-emerald-100 hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-8 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 leading-none">Tanggal</label>
                    <input 
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 leading-none">Kategori</label>
                    <select 
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all text-sm"
                      required
                    >
                      <option value="">Pilih Kategori</option>
                      {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 leading-none">Jumlah (Rp)</label>
                  <input 
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all text-sm font-bold"
                    placeholder="Contoh: 500000"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 leading-none">Keterangan</label>
                  <textarea 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all text-sm"
                    placeholder="Detail transaksi..."
                  />
                </div>
                <div className="pt-4 flex gap-4">
                  <button 
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl transition-all"
                  >
                    Batal
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-100 transition-all"
                  >
                    Simpan Data
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ReportPage = ({ transactions }: { transactions: Transaction[] }) => {
  const now = new Date();
  const [filterType, setFilterType] = useState<'all' | 'monthly' | 'yearly' | 'custom'>('all');
  const [startDate, setStartDate] = useState(format(startOfMonth(now), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(now, 'yyyy-MM-dd'));
  const [searchQuery, setSearchQuery] = useState('');

  const monthsList = useMemo(() => [
    { value: 0, label: 'Januari' },
    { value: 1, label: 'Februari' },
    { value: 2, label: 'Maret' },
    { value: 3, label: 'April' },
    { value: 4, label: 'Mei' },
    { value: 5, label: 'Juni' },
    { value: 6, label: 'Juli' },
    { value: 7, label: 'Agustus' },
    { value: 8, label: 'September' },
    { value: 9, label: 'Oktober' },
    { value: 10, label: 'November' },
    { value: 11, label: 'Desember' },
  ], []);

  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  const filteredData = useMemo(() => {
    return transactions.filter(t => {
      const d = parseISO(t.date);
      let isDateInRange = true;

      if (filterType !== 'all') {
        let start: Date;
        let end: Date;

        switch (filterType) {
          case 'monthly':
            {
              const targetMonthDate = new Date(selectedYear, selectedMonth, 1);
              start = startOfMonth(targetMonthDate);
              end = endOfMonth(targetMonthDate);
            }
            break;
          case 'yearly':
            {
              const targetYearDate = new Date(selectedYear, 0, 1);
              start = startOfYear(targetYearDate);
              end = endOfYear(targetYearDate);
            }
            break;
          case 'custom':
            start = startOfDay(parseISO(startDate));
            end = endOfDay(parseISO(endDate));
            break;
          default:
            start = startOfDay(now);
            end = endOfDay(now);
        }
        
        try {
          isDateInRange = isWithinInterval(d, { start, end });
        } catch {
          isDateInRange = true;
        }
      }

      const matchesSearch = t.category.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           t.description.toLowerCase().includes(searchQuery.toLowerCase());
      return isDateInRange && matchesSearch;
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, filterType, startDate, endDate, searchQuery, selectedMonth, selectedYear]);

  const reportPeriodLabel = useMemo(() => {
    switch(filterType) {
      case 'all': return 'Semua Waktu';
      case 'monthly': return `Bulan ${monthsList[selectedMonth].label} ${selectedYear}`;
      case 'yearly': return `Tahun ${selectedYear}`;
      case 'custom': return `${format(parseISO(startDate), 'dd MMM yy')} s/d ${format(parseISO(endDate), 'dd MMM yy')}`;
    }
  }, [filterType, startDate, endDate, selectedMonth, selectedYear, monthsList]);

  const summary = useMemo(() => {
    const income = filteredData.filter(t => t.type === TransactionType.INCOME).reduce((s, t) => s + t.amount, 0);
    const expense = filteredData.filter(t => t.type === TransactionType.EXPENSE).reduce((s, t) => s + t.amount, 0);
    return { income, expense, profit: income - expense };
  }, [filteredData]);

  const exportToCSV = () => {
    const headers = ['No', 'Tanggal', 'Tipe', 'Kategori', 'Jumlah', 'Keterangan'];
    const rows = filteredData.map((t, i) => [
      i + 1,
      t.date,
      t.type === TransactionType.INCOME ? 'Pemasukan' : 'Pengeluaran',
      t.category,
      t.amount,
      t.description.replace(/,/g, ';')
    ]);

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `laporan_keuangan_${reportPeriodLabel.replace(/ /g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(18);
    doc.setTextColor(45, 90, 39); // --primary color
    doc.text('Laporan Keuangan Elba Farm Finance', 14, 20);
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Periode: ${reportPeriodLabel}`, 14, 28);
    doc.text(`Dicetak pada: ${format(new Date(), 'dd MMMM yyyy HH:mm')}`, 14, 33);

    // Summary Section
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text('Ringkasan Keuangan', 14, 45);
    
    autoTable(doc, {
      startY: 50,
      head: [['Deskripsi', 'Total']],
      body: [
        ['Total Pemasukan', formatRupiah(summary.income)],
        ['Total Pengeluaran', formatRupiah(summary.expense)],
        ['Laba/Rugi Bersih', formatRupiah(summary.profit)],
      ],
      theme: 'striped',
      headStyles: { fillColor: [45, 90, 39] },
    });

    // Transactions Table
    const tableData = filteredData.map((t) => [
      t.date,
      t.type === TransactionType.INCOME ? 'Masuk' : 'Keluar',
      t.category,
      formatRupiah(t.amount),
      t.description
    ]);

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 15,
      head: [['Tanggal', 'Tipe', 'Kategori', 'Jumlah', 'Keterangan']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [79, 157, 68] }, // --secondary color
      styles: { fontSize: 8 },
      columnStyles: {
        3: { halign: 'right' },
      }
    });

    doc.save(`laporan_elba_farm_${reportPeriodLabel.replace(/ /g, '_')}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Laporan & Analisis</h2>
          <p className="text-slate-500 text-xs">Pantau performa bisnis kandang Anda</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button 
            onClick={exportToCSV}
            className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg font-bold transition-all"
          >
            <Download className="w-4 h-4" />
            Export ke CSV
          </button>
          <button 
            onClick={exportToPDF}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg font-bold transition-all shadow-sm shadow-primary/20"
          >
            <FileDown className="w-4 h-4" />
            Cetak PDF
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-col lg:flex-row items-end gap-6 mb-8">
          <div className="flex-1 w-full">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 ml-1">Rentang Laporan</label>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'monthly', label: 'Bulanan' },
                  { id: 'yearly', label: 'Tahunan' },
                  { id: 'custom', label: 'Kustom' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFilterType(f.id as any)}
                    className={cn(
                      "px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all",
                      filterType === f.id 
                        ? "bg-white text-primary shadow-sm" 
                        : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <AnimatePresence>
                {filterType === 'monthly' && (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="flex items-center gap-2 animate-none"
                  >
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(Number(e.target.value))}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:ring-4 focus:ring-primary/5 transition-all cursor-pointer text-slate-700"
                    >
                      {monthsList.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(Number(e.target.value))}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:ring-4 focus:ring-primary/5 transition-all cursor-pointer text-slate-700"
                    >
                      {Array.from({ length: 11 }, (_, i) => now.getFullYear() - 5 + i).map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </motion.div>
                )}

                {filterType === 'yearly' && (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="flex items-center gap-2 animate-none"
                  >
                    <select
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(Number(e.target.value))}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:ring-4 focus:ring-primary/5 transition-all cursor-pointer text-slate-700"
                    >
                      {Array.from({ length: 11 }, (_, i) => now.getFullYear() - 5 + i).map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </motion.div>
                )}

                {filterType === 'custom' && (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="flex items-center gap-2"
                  >
                    <input 
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700"
                    />
                    <span className="text-slate-400 text-[10px] font-bold">s/d</span>
                    <input 
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-bold outline-none focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              {filterType !== 'custom' && filterType !== 'monthly' && filterType !== 'yearly' && filterType !== 'all' && (
                <span className="text-[10px] font-bold text-primary bg-primary/5 px-3 py-1.5 rounded-lg border border-primary/10">
                  {reportPeriodLabel}
                </span>
              )}
            </div>
          </div>
          <div className="flex-1 w-full">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Cari Transaksi</label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text"
                placeholder="Cari kategori atau keterangan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-4 focus:ring-primary/5 text-sm font-medium transition-all"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8 pt-6 border-t border-slate-100">
          <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl">
            <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest mb-1">Pemasukan</p>
            <p className="text-xl font-extrabold text-emerald-700">{formatRupiah(summary.income)}</p>
          </div>
          <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl">
            <p className="text-[10px] font-bold text-rose-800 uppercase tracking-widest mb-1">Pengeluaran</p>
            <p className="text-xl font-extrabold text-rose-700">{formatRupiah(summary.expense)}</p>
          </div>
          <div className={cn("p-4 rounded-xl border", summary.profit >= 0 ? "bg-primary-light border-primary/10" : "bg-orange-50 border-orange-100")}>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-1 opacity-70">Laba Bersih</p>
            <p className={cn("text-xl font-extrabold", summary.profit >= 0 ? "text-primary" : "text-orange-700")}>
              {formatRupiah(summary.profit)}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-100 rounded-xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold uppercase text-[10px] tracking-wider">Tanggal</th>
                <th className="px-4 py-3 font-bold uppercase text-[10px] tracking-wider">Tipe</th>
                <th className="px-4 py-3 font-bold uppercase text-[10px] tracking-wider">Kategori</th>
                <th className="px-4 py-3 font-bold uppercase text-[10px] tracking-wider text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.map(t => (
                <tr key={t.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3 font-mono text-slate-500 text-xs">{t.date}</td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "px-2 py-0.5 rounded text-[9px] font-bold uppercase",
                      t.type === TransactionType.INCOME ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    )}>
                      {t.type === TransactionType.INCOME ? 'Masuk' : 'Keluar'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 font-medium">{t.category}</td>
                  <td className={cn("px-4 py-3 font-bold text-right", t.type === TransactionType.INCOME ? 'text-emerald-700' : 'text-rose-700')}>
                    {formatRupiah(t.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// --- Main Application ---
export default function App() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // Load Auth
  useEffect(() => {
    const savedAuth = localStorage.getItem(STORAGE_KEYS.AUTH);
    if (savedAuth) {
      setCurrentUser(JSON.parse(savedAuth));
    }
  }, []);

  // Sync Transactions from Firestore
  useEffect(() => {
    const q = query(collection(db, 'transactions'), orderBy('date', 'desc'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      })) as Transaction[];
      setTransactions(data);
      setIsInitializing(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'transactions');
      setIsInitializing(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = (user: UserAccount) => {
    setCurrentUser(user);
    localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem(STORAGE_KEYS.AUTH);
  };

  const addTransaction = async (t: Omit<Transaction, 'id'>) => {
    try {
      await addDoc(collection(db, 'transactions'), {
        ...t,
        createdAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'transactions');
    }
  };

  const updateTransaction = async (t: Transaction) => {
    try {
      const { id, ...data } = t;
      await updateDoc(doc(db, 'transactions', id), {
        ...data,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `transactions/${t.id}`);
    }
  };

  const deleteTransaction = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'transactions', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `transactions/${id}`);
    }
  };

  if (isInitializing) return (
    <div className="min-h-screen bg-emerald-50 flex items-center justify-center">
      <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 overflow-x-hidden">
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        user={currentUser as any} 
        onLogout={handleLogout} 
        onOpenLogin={() => setIsLoginModalOpen(true)}
      />
      
      <main className="md:ml-64 p-4 md:p-8 pb-24 md:pb-8 transition-all relative">
        {/* Global Header for Login (Top Right) */}
        <div className="hidden md:flex justify-end mb-6">
          {!currentUser ? (
            <button 
              onClick={() => setIsLoginModalOpen(true)}
              className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-xl font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
            >
              <User className="w-4 h-4" />
              Masuk
            </button>
          ) : (
            <div className="flex items-center gap-3 bg-white px-4 py-1.5 rounded-full border border-slate-200 shadow-sm">
              <div className="text-right">
                <p className="text-[10px] font-bold text-slate-900 leading-none">{currentUser.name}</p>
                <p className="text-[8px] text-slate-400 uppercase tracking-widest">{currentUser.role}</p>
              </div>
              <div className="w-8 h-8 bg-primary-light rounded-full flex items-center justify-center text-primary font-bold text-xs border border-primary/10">
                {currentUser.name.charAt(0)}
              </div>
            </div>
          )}
        </div>

        <header className="flex items-center justify-between mb-8 md:hidden">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center">
              <TrendingUp className="text-white w-5 h-5" />
            </div>
            <h1 className="text-lg font-bold tracking-tight">Elba Farm Finance</h1>
          </div>
          {!currentUser && (
            <button 
              onClick={() => setIsLoginModalOpen(true)}
              className="text-xs font-bold text-primary bg-primary-light px-3 py-1.5 rounded-lg"
            >
              Masuk
            </button>
          )}
        </header>

        <section>
          {activeTab === 'dashboard' && <Dashboard transactions={transactions} />}
          {activeTab === 'recap' && <SpecialRecap transactions={transactions} />}
          {activeTab === 'inflow' && (
            <TransactionManager 
              type={TransactionType.INCOME} 
              transactions={transactions} 
              onAdd={addTransaction}
              onUpdate={updateTransaction}
              onDelete={deleteTransaction}
              canEdit={currentUser?.role === 'admin'}
            />
          )}
          {activeTab === 'outflow' && (
            <TransactionManager 
              type={TransactionType.EXPENSE} 
              transactions={transactions} 
              onAdd={addTransaction}
              onUpdate={updateTransaction}
              onDelete={deleteTransaction}
              canEdit={currentUser?.role === 'admin'}
            />
          )}
          {activeTab === 'reports' && <ReportPage transactions={transactions} />}
        </section>

        {/* Decorative Blur elements */}
        <div className="fixed top-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-400/5 blur-[120px] rounded-full pointer-events-none -z-10" />
        <div className="fixed bottom-[-10%] left-[-10%] w-[30%] h-[30%] bg-blue-400/5 blur-[100px] rounded-full pointer-events-none -z-10" />
      </main>

      <LoginModal 
        isOpen={isLoginModalOpen} 
        onClose={() => setIsLoginModalOpen(false)} 
        onLogin={handleLogin} 
      />
    </div>
  );
}
