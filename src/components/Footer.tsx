import { Link } from 'react-router-dom';
import { ChefHat } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function Footer() {
  const { t } = useLanguage();
  const { isChefOrAdmin } = useAuth();

  return (
    <footer className="mt-20 border-t border-[#E6DDD0] bg-[#F2ECE1]/60">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-10 text-sm text-[#57534E] sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1C1917] text-[#FAF7F2]">
            <ChefHat className="h-4 w-4" />
          </span>
          <span className="font-editorial text-base font-bold text-[#1C1917]">{t.brand}</span>
          <span className="text-xs text-[#78716C]">— {t.brandTagline}</span>
        </div>

        <div className="flex items-center gap-6 text-xs font-medium">
          <Link to="/" className="hover:text-[#C84B31]">
            {t.nav.explore}
          </Link>
          <Link to="/cookbook" className="hover:text-[#C84B31]">
            {t.nav.cookbook}
          </Link>
          {isChefOrAdmin && (
            <Link to="/admin" className="hover:text-[#C84B31]">
              {t.nav.admin}
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}
