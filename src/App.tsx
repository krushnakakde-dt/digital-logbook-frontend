import { Loader2 } from "lucide-react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useMe, type Me } from "@/api/hooks/auth";
import { ErrorBox } from "@/components/ErrorBox";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { FillLayout } from "@/components/layout/FillLayout";
import Login from "@/pages/Login";
import Designer from "@/pages/admin/Designer";
import Entries from "@/pages/admin/Entries";
import EntryView from "@/pages/admin/EntryView";
import Import from "@/pages/admin/Import";
import LogsheetDetail from "@/pages/admin/LogsheetDetail";
import Logsheets from "@/pages/admin/Logsheets";
import Overview from "@/pages/admin/Overview";
import Reports from "@/pages/admin/Reports";
import Users from "@/pages/admin/Users";
import Fill from "@/pages/fill/Fill";
import History from "@/pages/fill/History";
import Home from "@/pages/fill/Home";

/** Where each role lands after login. */
function homeFor(me: Me) {
  return me.role === "admin" ? "/admin" : "/fill";
}

/** Routes by role. The backend checks the role again on every call. */
export default function App() {
  const meQuery = useMe();

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin" /> Loading…
      </div>
    );
  }
  if (meQuery.isError) {
    return (
      <div className="mx-auto mt-24 max-w-md p-4">
        <ErrorBox error={meQuery.error} onRetry={() => meQuery.refetch()} />
      </div>
    );
  }

  const me = meQuery.data;
  if (!me) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      {me.role === "admin" && (
        <Route path="/admin" element={<AdminLayout me={me} />}>
          <Route index element={<Overview me={me} />} />
          <Route path="logsheets" element={<Logsheets />} />
          <Route path="logsheets/:id" element={<LogsheetDetail />} />
          <Route path="versions/:id" element={<Designer />} />
          <Route path="entries" element={<Entries />} />
          <Route path="entries/:id" element={<EntryView />} />
          <Route path="import" element={<Import />} />
          <Route path="reports" element={<Reports />} />
          <Route path="users" element={<Users />} />
        </Route>
      )}
      {me.role === "operator" && (
        <Route path="/fill" element={<FillLayout me={me} />}>
          <Route index element={<Home me={me} />} />
          <Route path="entries/:id" element={<Fill />} />
          <Route path="history" element={<History />} />
        </Route>
      )}
      <Route path="*" element={<Navigate to={homeFor(me)} replace />} />
    </Routes>
  );
}
