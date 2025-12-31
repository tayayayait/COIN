import React from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, Tooltip, CartesianGrid } from 'recharts';
import { Card, Badge, clsx } from '../components/UI';
import { PortfolioStats } from '../types';

const MOCK_STATS: PortfolioStats = {
  totalEquity: 12450.75,
  availableMargin: 5200.0,
  dailyPnL: 450.25,
  dailyPnLPercent: 3.8,
  winRate: 68,
  maxDrawdown: -12.5,
};

const EQUITY_DATA = [
  { day: '월', val: 10000 },
  { day: '화', val: 10500 },
  { day: '수', val: 10200 },
  { day: '목', val: 11000 },
  { day: '금', val: 11800 },
  { day: '토', val: 12100 },
  { day: '일', val: 12450 },
];

export const PortfolioScreen: React.FC = () => {
  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <h2 className="text-2xl font-bold font-display tracking-tight">포트폴리오 요약</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover:border-primary/50 transition-colors">
          <div className="text-textSecondary text-sm mb-1 font-medium">총 자산 (Equity)</div>
          <div className="text-2xl font-bold font-mono text-textPrimary">
            ${MOCK_STATS.totalEquity.toLocaleString()}
          </div>
          <div className="text-xs text-textSecondary mt-2 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-warning"></span> 약 0.19 BTC
          </div>
        </Card>
        <Card className="hover:border-primary/50 transition-colors">
          <div className="text-textSecondary text-sm mb-1 font-medium">일간 손익 (Daily PnL)</div>
          <div className={clsx('text-2xl font-bold font-mono', MOCK_STATS.dailyPnL >= 0 ? 'text-success' : 'text-danger')}>
            {MOCK_STATS.dailyPnL >= 0 ? '+' : ''}
            {MOCK_STATS.dailyPnL}
          </div>
          <Badge variant={MOCK_STATS.dailyPnL >= 0 ? 'success' : 'danger'} className="mt-2">
            {MOCK_STATS.dailyPnL >= 0 ? '+' : ''}
            {MOCK_STATS.dailyPnLPercent}%
          </Badge>
        </Card>
        <Card className="hover:border-primary/50 transition-colors">
          <div className="text-textSecondary text-sm mb-1 font-medium">승률 (Win Rate)</div>
          <div className="text-2xl font-bold font-mono text-info">{MOCK_STATS.winRate}%</div>
          <div className="text-xs text-textSecondary mt-2">최근 30회 기준</div>
        </Card>
        <Card className="hover:border-primary/50 transition-colors">
          <div className="text-textSecondary text-sm mb-1 font-medium">가용 증거금</div>
          <div className="text-2xl font-bold font-mono text-textPrimary">
            ${MOCK_STATS.availableMargin.toLocaleString()}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 min-h-[350px] flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-semibold text-lg">자산 변동 추이</h3>
            <div className="flex gap-2">
              {['1주', '1개월', '3개월', '전체'].map((range) => (
                <button key={range} className="text-xs font-medium px-3 py-1.5 rounded-lg hover:bg-surface2 text-textSecondary transition-colors">
                  {range}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 w-full min-h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={EQUITY_DATA}>
                <defs>
                  <linearGradient id="colorEquity" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16A34A" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#D7DFE8" vertical={false} opacity={0.6} />
                <XAxis dataKey="day" stroke="#64748B" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#D7DFE8', borderRadius: '8px' }}
                  itemStyle={{ color: '#16A34A' }}
                  formatter={(value: number) => [`$${value.toLocaleString()}`, '총 자산']}
                  labelStyle={{ color: '#64748B', marginBottom: '4px' }}
                />
                <Area type="monotone" dataKey="val" stroke="#16A34A" strokeWidth={3} fill="url(#colorEquity)" activeDot={{ r: 6 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="flex flex-col">
          <h3 className="font-semibold mb-4 text-lg">최근 체결 요약</h3>
          <div className="space-y-4 overflow-y-auto max-h-[300px] pr-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex justify-between items-center text-sm border-b border-outline/30 pb-3 last:border-0 hover:bg-surface2/20 p-2 rounded-lg transition-colors">
                <div>
                  <div className="font-bold text-textPrimary">
                    BTC/USDT{' '}
                    <span className={clsx('text-xs ml-1 font-medium px-1.5 py-0.5 rounded', i % 2 === 0 ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success')}>
                      {i % 2 === 0 ? '숏 (Short)' : '롱 (Long)'}
                    </span>
                  </div>
                  <div className="text-xs text-textSecondary mt-1">익절 주문 체결</div>
                </div>
                <div className="text-right">
                  <div className={clsx('font-mono font-medium', i % 2 !== 0 ? 'text-success' : 'text-danger')}>
                    {i % 2 !== 0 ? '+' : '-'}${Math.floor(Math.random() * 100)}
                  </div>
                  <div className="text-[10px] text-textSecondary mt-0.5">10월 {10 + i}일 14:30</div>
                </div>
              </div>
            ))}
          </div>
          <button className="w-full text-center text-xs text-primary mt-auto pt-4 hover:underline">전체 체결 내역 보기</button>
        </Card>
      </div>
    </div>
  );
};
