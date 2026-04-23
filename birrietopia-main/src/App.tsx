import { Suspense, lazy } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppProvider } from "@/context/AppContext";
import { AuthProvider } from "@/context/AuthContext";
import { SubscriptionProvider } from "@/context/SubscriptionContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Layout } from "@/components/Layout";
import { LoadingScreen } from "@/components/LoadingScreen";
import { NotificationProvider } from "@/notifications/notificationContext";

const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Transactions = lazy(() => import("@/pages/Transactions"));
const AddTransaction = lazy(() => import("@/pages/AddTransaction"));
const Debter = lazy(() => import("@/pages/Debter"));
const Analytics = lazy(() => import("@/pages/Analytics"));
const Settings = lazy(() => import("@/pages/Settings"));
const Login = lazy(() => import("@/pages/Login"));
const Subscription = lazy(() => import("@/pages/Subscription"));
const Roles = lazy(() => import("@/pages/Roles"));
const SyncStatus = lazy(() => import("@/pages/SyncStatus"));
const Invoices = lazy(() => import("@/pages/Invoices"));
const Inventory = lazy(() => import("@/pages/Inventory"));
const BudgetPage = lazy(() => import("@/pages/Budget"));
const CashFlow = lazy(() => import("@/pages/CashFlow"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

const queryClient = new QueryClient();

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <SubscriptionProvider>
        <AuthProvider>
        <AppProvider>
        <NotificationProvider>
          <BrowserRouter>
            <Suspense fallback={<LoadingScreen />}>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/transactions" element={<Transactions />} />
                  <Route path="/debter" element={<Debter />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/invoices" element={<Invoices />} />
                  <Route path="/inventory" element={<Inventory />} />
                  <Route path="/budget" element={<BudgetPage />} />
                  <Route path="/cashflow" element={<CashFlow />} />
                </Route>
                <Route path="/transactions/add" element={<AddTransaction />} />
                <Route path="/transactions/edit/:id" element={<AddTransaction />} />
                <Route path="/login" element={<Login />} />
                <Route path="/subscription" element={<Subscription />} />
                <Route path="/roles" element={<Roles />} />
                <Route path="/sync" element={<SyncStatus />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </NotificationProvider>
        </AppProvider>
        </AuthProvider>
        </SubscriptionProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
