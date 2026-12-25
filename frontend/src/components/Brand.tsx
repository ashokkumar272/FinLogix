import mark from '../mark.svg';

export function Brand() {
  return <span className="inline-flex items-center gap-2.5 font-extrabold text-2xl tracking-tight text-slate-950">
    <img src={mark} alt="" width="36" height="36" />FinLogix
  </span>;
}
