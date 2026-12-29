import { useEffect, useState } from "react";
import CheckIn from "./pages/CheckIn";
import TeamDesk from "./pages/TeamDesk";
import FigmaCursor from "./components/FigmaCursor";

function isDeskRoute() {
  const path = window.location.pathname.replace(/\/+$/, "");
  return path === "/desk" || window.location.hash.startsWith("#/desk");
}

export default function App() {
  const [desk, setDesk] = useState(isDeskRoute);

  useEffect(() => {
    const sync = () => setDesk(isDeskRoute());
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  return (
    <>
      <FigmaCursor />
      {desk ? <TeamDesk /> : <CheckIn />}
    </>
  );
}
