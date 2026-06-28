import { ConfigProvider, theme } from 'antd';

import { AppProviders } from './providers/AppProviders';
import { AppRoutes } from './routes/AppRoutes';

export const App = () => {
  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          borderRadius: 8,
          colorPrimary: '#4f8cff',
        },
      }}
    >
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </ConfigProvider>
  );
};
