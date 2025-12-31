import React from 'react';
import { Gift, CheckCircle2, Circle, Trophy } from 'lucide-react';
import { Card, Button, Badge } from '../components/UI';
import { Mission } from '../types';

const MISSIONS: Mission[] = [
  { id: '1', title: '첫 거래 완료하기', progress: 1, total: 1, reward: '100 XP', status: 'Claimed' },
  { id: '2', title: '누적 거래액 $1,000 달성', progress: 850, total: 1000, reward: '500 XP', status: 'Active' },
  { id: '3', title: '스탑로스(Stop Loss) 3회 사용', progress: 1, total: 3, reward: '미스터리 박스', status: 'Active' },
  { id: '4', title: '7일 연속 접속하기', progress: 3, total: 7, reward: '메달: 꾸준한 트레이더', status: 'Active' },
];

export const RewardsScreen: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="bg-gradient-to-r from-primary to-info rounded-2xl p-8 text-white shadow-xl relative overflow-hidden ring-1 ring-white/10">
        <div className="relative z-10">
          <h2 className="text-3xl font-bold mb-2 tracking-tight">레벨 5</h2>
          <p className="opacity-90 mb-6 text-lg">마스터 트레이더</p>
          <div className="w-full max-w-md bg-black/20 rounded-full h-3 mb-2 backdrop-blur-sm">
            <div className="bg-warning h-full rounded-full w-[65%] shadow-[0_0_10px_rgba(245,158,11,0.5)]"></div>
          </div>
          <p className="text-sm opacity-80 font-medium">다음 레벨까지 3,250 / 5,000 XP</p>
        </div>
        <Trophy className="absolute right-8 top-1/2 -translate-y-1/2 text-white/10 w-48 h-48 rotate-12" />
      </div>

      <div>
        <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
          <Gift className="text-primary" /> 데일리 미션
        </h3>
        <div className="grid gap-4">
          {MISSIONS.map((m) => (
            <Card key={m.id} className="flex flex-col sm:flex-row items-center gap-4 justify-between group hover:border-primary/50 transition-all hover:bg-surface1/50">
              <div className="flex items-center gap-4 w-full sm:w-auto">
                <div className="text-primary">
                  {m.status === 'Claimed' ? (
                    <CheckCircle2 size={28} className="text-success" />
                  ) : (
                    <Circle size={28} className="text-outline group-hover:text-primary transition-colors" />
                  )}
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-textPrimary text-base">{m.title}</h4>
                  <div className="flex items-center gap-3 mt-1.5">
                    <div className="w-32 h-2 bg-surface2 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-500"
                        style={{ width: `${Math.min(100, (m.progress / m.total) * 100)}%` }}
                      ></div>
                    </div>
                    <span className="text-xs text-textSecondary font-mono">
                      {m.progress}/{m.total}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                <Badge variant="warning" className="px-3 py-1">
                  {m.reward}
                </Badge>
                {m.status === 'Claimed' ? (
                  <Button variant="ghost" disabled size="S" className="text-textSecondary">
                    완료됨
                  </Button>
                ) : (
                  <Button variant="primary" size="S" disabled={m.progress < m.total} className="px-6 font-bold">
                    보상 받기
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
