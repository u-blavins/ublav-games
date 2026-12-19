import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ComingSoonPage } from "./pages/ComingSoonPage";
import { HomePage } from "./pages/HomePage";

const SmackTheGrinchGame = lazy(() =>
  import("./games/smack-the-grinch/SmackTheGrinchGame").then((m) => ({
    default: m.SmackTheGrinchGame,
  }))
);
const ElfSlingGame = lazy(() =>
  import("./games/elf-sling/ElfSlingGame").then((m) => ({
    default: m.ElfSlingGame,
  }))
);
const ReindeerDashGame = lazy(() =>
  import("./games/reindeer-dash/ReindeerDashGame").then((m) => ({
    default: m.ReindeerDashGame,
  }))
);
const JingleSleighGame = lazy(() =>
  import("./games/jingle-sleigh/JingleSleighGame").then((m) => ({
    default: m.JingleSleighGame,
  }))
);
const NutcrackerGame = lazy(() =>
  import("./games/nutcracker/NutcrackerGame").then((m) => ({
    default: m.NutcrackerGame,
  }))
);
const ElfJumpGame = lazy(() =>
  import("./games/elf-jump/ElfJumpGame").then((m) => ({
    default: m.ElfJumpGame,
  }))
);
const RudolphRunGame = lazy(() =>
  import("./games/rudolph-run/RudolphRunGame").then((m) => ({
    default: m.RudolphRunGame,
  }))
);

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="shell" />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/smack-the-grinch" element={<SmackTheGrinchGame />} />
          <Route path="/smack-the-grinch/" element={<SmackTheGrinchGame />} />
          <Route path="/elf-sling" element={<ElfSlingGame />} />
          <Route path="/elf-sling/" element={<ElfSlingGame />} />
          <Route path="/reindeer-dash" element={<ReindeerDashGame />} />
          <Route path="/reindeer-dash/" element={<ReindeerDashGame />} />
          <Route path="/jingle-sleigh" element={<JingleSleighGame />} />
          <Route path="/jingle-sleigh/" element={<JingleSleighGame />} />
          <Route path="/nutcracker" element={<NutcrackerGame />} />
          <Route path="/nutcracker/" element={<NutcrackerGame />} />
          <Route path="/elf-jump" element={<ElfJumpGame />} />
          <Route path="/elf-jump/" element={<ElfJumpGame />} />
          <Route path="/rudolph-run" element={<RudolphRunGame />} />
          <Route path="/rudolph-run/" element={<RudolphRunGame />} />
          <Route path="/:slug" element={<ComingSoonPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
