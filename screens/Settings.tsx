import React from 'react';
import { Card, Button, Input, Badge } from '../components/UI';

export const SettingsScreen: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold font-display tracking-tight">설정</h2>

      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-lg">프로필</h3>
            <p className="text-sm text-textSecondary">기본 계정 정보를 관리합니다.</p>
          </div>
          <Badge variant="info">Demo</Badge>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="닉네임" placeholder="demo_user" />
          <Input label="이메일" placeholder="demo@mockinvest.io" />
        </div>
        <Button variant="primary" size="S" className="w-fit">
          저장
        </Button>
      </Card>

      <Card className="space-y-4">
        <div>
          <h3 className="font-semibold text-lg">보안</h3>
          <p className="text-sm text-textSecondary">비밀번호 변경 및 2FA 설정</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="현재 비밀번호" placeholder="••••••••" type="password" />
          <Input label="새 비밀번호" placeholder="••••••••" type="password" />
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="S">
            2FA 설정
          </Button>
          <Button variant="primary" size="S">
            변경
          </Button>
        </div>
      </Card>
    </div>
  );
};
