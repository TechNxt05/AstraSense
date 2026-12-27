export function Footer() {
  return (
    <footer className="border-t border-space-700/80 bg-space-900/90 px-4 py-4 text-xs leading-relaxed text-slate-400 md:px-6">
      Data: NOAA SWPC, NASA/JPL CNEOS Sentry, ExoFOP-TESS (NASA/Caltech), GFZ Potsdam Kp index (CC BY 4.0). An
      independent project, not affiliated with NASA or NOAA. For safety decisions use{" "}
      <a className="text-cyan-300 underline underline-offset-2" href="https://www.swpc.noaa.gov/">official NOAA alerts</a>.
    </footer>
  );
}
