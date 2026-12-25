import { ReactNode, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Brand } from './Brand';

const slides = [
  ['Your money, in focus.', 'Track spending, manage budgets, and see where your money goes.'],
  ['Know your cash flow.', 'Compare income and expenses over the period that matters to you.'],
  ['Plan the month ahead.', 'Set a monthly budget and get personalized tips based on your spending.'],
];

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export default function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const [slide, setSlide] = useState(0);
  const move = (step: number) => setSlide((slide + slides.length + step) % slides.length);
  return (
    <div className="auth">
      <section className="auth-panel">
        <Brand />
        <div className="auth-form">
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {children}
          <footer>{footer}</footer>
        </div>
      </section>
      <aside className="landscape" aria-label="FinLogix features">
        <div aria-live="polite">
          <h2>{slides[slide][0]}</h2>
          <p>{slides[slide][1]}</p>
        </div>
        <div className="flex items-center justify-between mt-7">
          <div className="flex gap-2" aria-hidden>
            {slides.map(([name], i) => <span key={name} className={i === slide ? 'current' : ''} />)}
          </div>
          <div className="flex gap-3">
            <button aria-label="Previous feature" onClick={() => move(-1)}><ArrowLeft size={19} /></button>
            <button aria-label="Next feature" onClick={() => move(1)}><ArrowRight size={19} /></button>
          </div>
        </div>
      </aside>
    </div>
  );
}
