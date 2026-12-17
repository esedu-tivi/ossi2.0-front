import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/utils/auth-context';

/**
 * "Palaa": back to the previous page. A page opened in a new tab (e.g. a theme from a link) has
 * no previous page in the tab, so it goes to the user's front page instead.
 */
const BackButton = (
  props: React.ComponentProps<typeof Button>
) => {
  const navigate = useNavigate();
  const { role } = useAuth();
  // React Router keeps the page's place in the tab's history (idx): 0 is the tab's first page,
  // also after a redirect such as /themes/5 -> /studentdashboard/themes/5, which replaces it.
  const firstPage = () => ((window.history.state as { idx?: number } | null)?.idx ?? 0) === 0;
  const frontPage = role === 'teacher' ? '/teacherdashboard' : '/studentdashboard';

  return (
    <Button
      variant="outline"
      className="mb-2.5"
      onClick={() => (firstPage() ? navigate(frontPage) : navigate(-1))}
      {...props}
    >
      <ArrowLeft className="mr-2 h-4 w-4" />
      Palaa
    </Button>
  );
};

export default BackButton;
