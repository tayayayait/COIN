import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { MarketsScreen } from './screens/Markets';
import { TradeScreen } from './screens/Trade';
import { PortfolioScreen } from './screens/Portfolio';
import { RewardsScreen } from './screens/Rewards';
import { RankingScreen } from './screens/Ranking';
import { SettingsScreen } from './screens/Settings';

const App: React.FC = () => {
  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/markets" replace />} />
          <Route path="/markets" element={<MarketsScreen />} />
          <Route path="/trade" element={<TradeScreen />} />
          <Route path="/portfolio" element={<PortfolioScreen />} />
          <Route path="/rewards" element={<RewardsScreen />} />
          <Route path="/ranking" element={<RankingScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="*" element={<Navigate to="/markets" replace />} />
        </Routes>
      </Layout>
    </HashRouter>
  );
};

export default App;
