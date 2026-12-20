import { Link } from 'react-router-dom';
import { ArrowLeft, ChefHat } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function NotFoundPage() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F2ECE1] text-[#C84B31]">
        <ChefHat className="h-8 w-8" />
      </span>
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.25em] text-[#C84B31]">
        {t.notFound.code}
      </p>
      <h1 className="font-editorial mt-2 text-3xl font-semibold text-[#1C1917] sm:text-4xl">
        {t.notFound.title}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-[#57534E]">{t.notFound.subtitle}</p>
      <Link
        to="/"
        className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#1C1917] px-6 py-2.5 text-xs font-semibold text-[#FAF7F2] transition hover:bg-[#C84B31]"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.notFound.backHome}
      </Link>
    </div>
  );
}
