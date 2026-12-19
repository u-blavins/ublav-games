import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ElfSlingGame } from "./games/elf-sling/ElfSlingGame";
import { ReindeerDashGame } from "./games/reindeer-dash/ReindeerDashGame";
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
        <Route path="/:slug" element={<ComingSoonPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
