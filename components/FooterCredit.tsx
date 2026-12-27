import { REPO_URL } from "@/config/site";

export default function FooterCredit() {
  const link = "text-ink-dim underline-offset-2 transition hover:text-ink hover:underline";

  return (
    <div className="relative inline-flex max-w-full items-center justify-center">
      {/* weak dark fade behind the credit — soft-edged, no hard pill outline */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-[-18px] inset-y-[-6px] rounded-full bg-bg-deep/70 blur-[10px]"
      />

      <div className="relative flex flex-wrap items-center justify-center gap-x-[clamp(3px,1.4vw,6px)] gap-y-[4px] text-[length:clamp(9px,2.7vw,13.5px)] font-semibold leading-none text-ink-soft">
        <span className="text-ink-mute">Original by</span>

        <a href="https://github.com/Younesfdj/gitfut" target="_blank" rel="noopener" className={link}>
          @Younes
        </a>

        <span className="text-ink-mute">·</span>

        <a href={REPO_URL} target="_blank" rel="noopener" className={link}>
          Fork by @abrar-fahim-priom
        </a>
      </div>
    </div>
  );
}
