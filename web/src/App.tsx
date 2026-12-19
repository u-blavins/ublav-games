import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ElfJumpGame } from "./games/elf-jump/ElfJumpGame";
import { ElfSlingGame } from "./games/elf-sling/ElfSlingGame";
import { JingleSleighGame } from "./games/jingle-sleigh/JingleSleighGame";
import { NutcrackerGame } from "./games/nutcracker/NutcrackerGame";
import { ReindeerDashGame } from "./games/reindeer-dash/ReindeerDashGame";
import { RudolphRunGame } from "./games/rudolph-run/RudolphRunGame";
import { SmackTheGrinchGame } from "./games/smack-the-grinch/SmackTheGrinchGame";
import { ComingSoonPage } from "./pages/ComingSoonPage";
import { HomePage } from "./pages/HomePage";

export function App() {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  );
}
