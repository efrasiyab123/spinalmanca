import { Suspense } from "react";
import AdminPage from "./AdminClient";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
        </div>
      }
    >
      <AdminPage />
    </Suspense>
  );
}
