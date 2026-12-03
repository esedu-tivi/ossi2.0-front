import BrandLogo from '@/components/common/brand-logo';
import { useMsal } from "@azure/msal-react";
import { loginRequest } from "../../authConfig";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LogIn } from "lucide-react";
import { lazy, Suspense } from "react";

// Only the Vite dev server with VITE_DEV_LOGIN=true shows the dev login; in
// production builds import.meta.env.DEV is false and the form is not bundled.
const showDevLogin = import.meta.env.DEV && import.meta.env.VITE_DEV_LOGIN === "true";
const DevLoginForm = showDevLogin ? lazy(() => import("./DevLoginForm")) : null;

const Login = () => {
  const { instance } = useMsal();

  // Starts login using redirect flow
  // User is navigated to Microsoft login screen
  // When login is successful user is redirected back to program with the authentication data
  const handleLogin = () => {
    instance.loginRedirect(loginRequest);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-darker via-brand-dark to-brand-darker p-4">
      <Card className="w-full max-w-md gap-0 overflow-hidden pt-0 shadow-xl">
        <div className="flex justify-center border-b-4 border-brand-lime bg-brand-dark px-6 py-6">
          <BrandLogo className="h-14" />
        </div>
        <CardHeader className="pt-6 text-center">
          <CardTitle className="text-3xl font-bold tracking-tight text-heading">
            Ossi 2.0
          </CardTitle>
          <CardDescription className="text-base">
            Etel&auml;-Savon ammattiopisto
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-6 pb-8">
          <Button size="lg" onClick={handleLogin}>
            <LogIn />
            Kirjaudu Sis&auml;&auml;n
          </Button>
          {DevLoginForm && (
            <Suspense fallback={null}>
              <DevLoginForm />
            </Suspense>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Login;
