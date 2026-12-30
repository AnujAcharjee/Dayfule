import { BookOpen, ChevronDown } from 'lucide-react';

export function PhoneAppFocus() {
  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto phone-scroll pb-2 text-xs leading-relaxed">
      <p>This is a guide to your phone’s built-in Focus mode. Your phone pauses the apps you choose and manages the schedule. Dayfule needs no extra permissions.</p>
      <p className="opacity-75">Available only on supported Android phones.</p>
      <details className="group rounded-xl border border-current/15 p-3">
        <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
          <BookOpen size={16} aria-hidden="true" />
          <span className="flex-1">Setup guide</span>
          <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
        </summary>
        <div className="space-y-3 pt-3">
          <section>
            <h3 className="font-semibold">Digital Wellbeing</h3>
            <ol className="list-decimal space-y-1 pl-4 opacity-85">
              <li>In Settings, open Digital Wellbeing &amp; parental controls, then tap Focus mode.</li>
              <li>Select the apps you want to pause.</li>
              <li>Tap Turn on now or Set a schedule to choose days and times.</li>
            </ol>
          </section>
          <section>
            <h3 className="font-semibold">Samsung Galaxy</h3>
            <ol className="list-decimal space-y-1 pl-4 opacity-85">
              <li>In Settings, open Modes and Routines, then Modes.</li>
              <li>Tap Add mode, choose Custom, and give it a name.</li>
              <li>Under Stay focused, choose Restrict app usage. Use Turn on automatically to set a schedule.</li>
            </ol>
          </section>
        </div>
      </details>
    </div>
  );
}
