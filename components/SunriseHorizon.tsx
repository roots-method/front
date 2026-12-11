/**
 * Home hero artwork: the sunrise logo drawn at hero scale, with a dotted arc
 * of workflow stages rising over it.
 *
 * Server-rendered. The SVG is decoration; the stages are a real list so screen
 * readers get them in order. Each stage chip is placed by percentage of the
 * 1440 x 372 stage, so the art scales as one piece. Below 760px the stage
 * stops shrinking and is cropped to its centre instead (see home-editorial.css).
 *
 * Colours come from tokens: the arc, stage numbers and the active chip use the
 * brand blue (--warm-accent), the sun keeps the logo's terracotta (--warm-sun).
 */
const STAGES = [
  { num: "01", label: "Intake", x: 32.36, y: 53.76 },
  { num: "02", label: "Triage", x: 39.24, y: 19.09 },
  { num: "03", label: "Decide", x: 50, y: 5.91, active: true },
  { num: "04", label: "Approve", x: 60.76, y: 19.09 },
  { num: "05", label: "Report", x: 67.64, y: 53.76 },
];

export default function SunriseHorizon() {
  return (
    <div className="sunrise">
      <div className="sunrise__stage">
        <svg className="sunrise__art" viewBox="0 0 1440 372" aria-hidden="true" focusable="false">
          <defs>
            <clipPath id="sunrise-sky">
              <rect x="0" y="0" width="1440" height="292" />
            </clipPath>
          </defs>
          <path className="sunrise__arc" d="M450 292 A270 270 0 0 1 990 292" />
          <g clipPath="url(#sunrise-sky)">
            <path className="sunrise__sun" d="M600 292 A120 120 0 0 1 840 292 Z" />
          </g>
          <path className="sunrise__line sunrise__line--horizon" d="M160 292 H1280" />
          <path className="sunrise__line sunrise__line--two" d="M330 318 H1110" />
          <path className="sunrise__line sunrise__line--three" d="M470 340 H970" />
        </svg>

        <ol className="sunrise__stages" aria-label="How a workflow runs with Arka">
          {STAGES.map((stage) => (
            <li
              key={stage.num}
              className={stage.active ? "sunrise__chip sunrise__chip--active" : "sunrise__chip"}
              style={{ left: `${stage.x}%`, top: `${stage.y}%` }}
            >
              <span className="sunrise__chip-num">{stage.num}</span>
              {stage.label}
            </li>
          ))}
        </ol>

        <p className="sunrise__caption sunrise__caption--start">Every workflow, start to finish</p>
        <p className="sunrise__caption sunrise__caption--end">Agents decide, people approve</p>
      </div>
    </div>
  );
}
