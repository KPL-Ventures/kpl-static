import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StitchIn } from "@/components/stitch-in";
import { MAILTO } from "@/lib/site";

export const metadata: Metadata = { title: "KPL Ventures, about" };

const RULE = "× × × × × × × × × × × ×";

const SECTIONS: { title: string; delay: number; items: [number, React.ReactNode][] }[] = [
  {
    title: "HOW WE WORK",
    delay: 400,
    items: [
      [440, "Connect: share your deck with the team"],
      [470, "Deep dive: the team, the idea and the tech"],
      [500, "Decision: a fast answer, usually under three weeks"],
      [530, "Partnership: capital, advice, introductions, people in the US and UK"],
    ],
  },
  {
    title: "PORTFOLIO",
    delay: 580,
    items: [
      [620, "MetaCare, healthtech: simpler GP referrals"],
      [650, "iXCricket, sports science: performance data for cricketers"],
      [680, "Acendis, fintech: financial signals from complex data"],
    ],
  },
  {
    title: "TEAM",
    delay: 730,
    items: [
      [770, "Anil Patel, Managing Partner, Helensvale: co-founder of VirtualMGR"],
      [800, "Sam Stevens, Senior Analyst, Brisbane: due diligence and portfolio support"],
    ],
  },
  {
    title: "INVESTORS",
    delay: 830,
    items: [
      [850, "Back Australia's best, from pre-seed to Series A"],
      [870, "Invest alongside operators who have built and scaled companies"],
      [
        890,
        <a key="invest" href={`${MAILTO}?subject=Investing%20with%20KPL%20Ventures`}>
          Invest with KPL
        </a>,
      ],
    ],
  },
  {
    title: "FOUNDERS",
    delay: 910,
    items: [
      [
        940,
        <a key="pitch" href={`${MAILTO}?subject=Pitch%20for%20KPL%20Ventures`}>
          Pitch your idea
        </a>,
      ],
      [970, "Outside Australia? We consider strong Australian links."],
    ],
  },
];

export default function About() {
  return (
    <div className="site site-about">
      <SiteHeader page="about" />
      <div className="ab">
        <main>
          <StitchIn as="h1" delay={200}>
            <span className="dim">×</span> ABOUT KPL VENTURES
          </StitchIn>
          <StitchIn delay={240}>
            KPL Ventures backs Australia&apos;s boldest founders and helps them scale from Australia to the US and UK.
          </StitchIn>
          <StitchIn delay={280}>
            We invest in software, healthtech, fintech and deep tech, from pre-seed to Series A. The team are operators
            who have built and scaled companies themselves.
          </StitchIn>
          <StitchIn delay={320}>
            Send us a <a href={MAILTO}>deck</a> or find us at 20 Kingston Drive, Helensvale QLD.
          </StitchIn>
          <StitchIn delay={360} className="rule" hidden>
            {RULE}
          </StitchIn>
          {SECTIONS.map((section) => (
            <div key={section.title} className="group">
              <StitchIn as="h2" delay={section.delay}>
                <span className="dim">××</span> {section.title}
              </StitchIn>
              {section.items.map(([delay, item]) => (
                <StitchIn key={delay} delay={delay} className="li">
                  - {item}
                </StitchIn>
              ))}
            </div>
          ))}
          <StitchIn delay={1010} className="rule" hidden>
            {RULE}
          </StitchIn>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
