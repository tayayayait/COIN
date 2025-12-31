import React from 'react';
import { Medal } from 'lucide-react';
import { Card, Badge, clsx } from '../components/UI';
import { UserRank } from '../types';

const LEADERBOARD: UserRank[] = [
  { rank: 1, username: 'CryptoKing', metricValue: 452.3, isMe: false },
  { rank: 2, username: 'AlphaSeeker', metricValue: 312.1, isMe: false },
  { rank: 3, username: 'MoonWalker', metricValue: 289.5, isMe: false },
  { rank: 4, username: 'SatoshiFan', metricValue: 154.2, isMe: false },
  { rank: 5, username: 'demo_user', metricValue: 142.8, isMe: true },
  { rank: 6, username: 'BearHunter', metricValue: 120.0, isMe: false },
  { rank: 7, username: 'DiamondHands', metricValue: 98.4, isMe: false },
];

export const RankingScreen: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="text-center py-8">
        <h2 className="text-3xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-primary to-info inline-block mb-3">
          글로벌 랭킹
        </h2>
        <p className="text-textSecondary">
          이번 주 총 상금 <span className="text-textPrimary font-bold">$50,000</span> (모의 자산)
        </p>
      </div>

      <Card padding="none" className="overflow-hidden border-none ring-1 ring-outline shadow-2xl shadow-black/10">
        <table className="w-full text-left">
          <thead className="bg-surface2 text-xs text-textSecondary font-medium">
            <tr>
              <th className="p-4 w-20 text-center">순위</th>
              <th className="p-4">트레이더</th>
              <th className="p-4 text-right">수익률 (ROE)</th>
              <th className="p-4 text-right hidden sm:table-cell">승률</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline/50">
            {LEADERBOARD.map((user) => (
              <tr
                key={user.rank}
                className={clsx(
                  'transition-colors',
                  user.isMe ? 'bg-primary/10 border-l-4 border-l-primary' : 'hover:bg-surface2/30',
                )}
              >
                <td className="p-4 text-center font-bold font-mono text-lg">
                  {user.rank === 1 && <Medal className="inline text-yellow-400 drop-shadow-md" size={24} />}
                  {user.rank === 2 && <Medal className="inline text-gray-300 drop-shadow-md" size={24} />}
                  {user.rank === 3 && <Medal className="inline text-amber-600 drop-shadow-md" size={24} />}
                  {user.rank > 3 && <span className="text-textSecondary opacity-60">#{user.rank}</span>}
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={clsx(
                        'w-9 h-9 rounded-full border border-outline flex items-center justify-center text-sm font-bold shadow-sm',
                        user.isMe ? 'bg-primary text-white border-primary' : 'bg-surface2 text-textSecondary',
                      )}
                    >
                      {user.username.charAt(0).toUpperCase()}
                    </div>
                    <span className={clsx('font-medium', user.isMe && 'text-primary font-bold')}>{user.username}</span>
                  </div>
                </td>
                <td className="p-4 text-right font-mono text-success font-bold text-base">+{user.metricValue}%</td>
                <td className="p-4 text-right hidden sm:table-cell">
                  <Badge variant="info">{(60 + Math.random() * 30).toFixed(0)}%</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
};
