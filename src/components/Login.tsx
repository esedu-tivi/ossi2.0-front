import BrandLogo from '@/components/common/brand-logo';
import { useMsal } from "@azure/msal-react";
import { loginRequest } from "../../authConfig";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LogIn } from "lucide-react";
import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { SUPERVISOR_LOGIN } from "./JobSupervisorAccess/supervisor-paths";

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
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-muted p-4">
      <BrandLogo className="h-14" />
      <Card className="w-full max-w-md gap-0 shadow-none">
        <CardHeader className="text-center">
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
          <p className="text-sm text-muted-foreground">
            Työpaikkaohjaaja?{" "}
            <Link to={SUPERVISOR_LOGIN} className="underline underline-offset-4 hover:text-foreground">
              Kirjaudu sähköpostiin tulevalla koodilla
            </Link>
          </p>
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
