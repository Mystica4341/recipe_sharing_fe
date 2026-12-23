import { Link } from 'react-router-dom';
import { ArrowUp, ChefHat, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const GITHUB_URL = 'https://github.com/Mystica4341';

export function Footer() {
  const { t } = useLanguage();
  const { currentUser, isChefOrAdmin } = useAuth();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-20 border-t border-[#292524] bg-[#1C1917] text-[#FAF7F2]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand & Editorial Description */}
          <div className="lg:col-span-4">
            <Link to="/" className="group inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C84B31] text-white transition-transform group-hover:scale-105">
                <ChefHat className="h-5 w-5" />
              </span>
              <div className="flex flex-col">
                <span className="font-editorial text-xl font-bold leading-none tracking-tight text-[#FAF7F2]">
                  {t.brand}
                </span>
                <span className="mt-1 text-[13px] text-[#A8A29E]">{t.brandTagline}</span>
              </div>
            </Link>
            <p className="mt-4 max-w-xs text-xs leading-relaxed text-[#A8A29E]">
              {t.footer.description}
            </p>
          </div>

          {/* Column 2: Quick Explore Filters */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D6CBBC]">
              {t.footer.exploreHeading}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-[#A8A29E]">
              <li>
                <Link to="/" className="transition hover:text-[#FAF7F2]">
                  {t.footer.allRecipes}
                </Link>
              </li>
              <li>
                <Link to="/?sort=mostViewed" className="transition hover:text-[#FAF7F2]">
                  {t.footer.mostViewed}
                </Link>
              </li>
              <li>
                <Link to="/?difficulty=EASY" className="transition hover:text-[#FAF7F2]">
                  {t.footer.easyDishes}
                </Link>
              </li>
              <li>
                <Link to="/?category=vegan" className="transition hover:text-[#FAF7F2]">
                  {t.footer.veganDishes}
                </Link>
              </li>
              <li>
                <Link to="/?category=soup" className="transition hover:text-[#FAF7F2]">
                  {t.footer.soupDishes}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Smart Account & Tools */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D6CBBC]">
              {t.footer.accountHeading}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-[#A8A29E]">
              <li>
                <Link to="/cookbook" className="transition hover:text-[#FAF7F2]">
                  {t.nav.cookbook}
                </Link>
              </li>
              {currentUser ? (
                <>
                  <li>
                    <Link to="/profile" className="transition hover:text-[#FAF7F2]">
                      {t.nav.profile}
                    </Link>
                  </li>
                  <li>
                    <Link to="/notifications" className="transition hover:text-[#FAF7F2]">
                      {t.nav.notifications}
                    </Link>
                  </li>
                  {isChefOrAdmin && (
                    <li>
                      <Link to="/admin" className="transition hover:text-[#C84B31]">
                        {t.nav.admin}
                      </Link>
                    </li>
                  )}
                </>
              ) : (
                <li>
                  <Link to="/auth" className="transition hover:text-[#C84B31]">
                    {t.footer.signInOrUp}
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Column 4: About & GitHub */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D6CBBC]">
              {t.footer.aboutHeading}
            </h3>
            <p className="mt-4 text-xs leading-relaxed text-[#A8A29E]">{t.footer.aboutText}</p>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#44403C] bg-[#292524]/70 px-3.5 py-2 text-xs font-medium text-[#FAF7F2] transition hover:border-[#C84B31] hover:bg-[#C84B31] hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="h-3.5 w-3.5 fill-current"
              >
                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
              </svg>
              <span>{t.footer.githubLabel}</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>
          </div>
        </div>

        {/* Bottom Copyright & Back-to-Top Bar */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[#292524] pt-6 sm:flex-row">
          <p className="text-xs text-[#78716C]">{t.footer.copyright}</p>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#44403C] px-3.5 py-1.5 text-xs font-medium text-[#D6CBBC] transition hover:border-[#C84B31] hover:text-white cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5 text-[#C84B31]" />
            {t.footer.backToTop}
          </button>
        </div>
      </div>
    </footer>
  );
}
