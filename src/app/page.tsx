import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StitchStory } from "@/components/stitch-story";

export default function Home() {
  return (
    <div className="site">
      <SiteHeader page="home" />
      <StitchStory />
      <SiteFooter />
    </div>
  );
}
