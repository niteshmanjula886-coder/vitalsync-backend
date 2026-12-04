import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from './components/ui';
import { AppRoutes } from './routes/AppRoutes';
import { AuthProvider } from './store/AuthContext';
import { ThemeProvider } from './store/ThemeContext';

export function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
