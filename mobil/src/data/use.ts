import { useSyncExternalStore } from "react";
import { getState, subscribe } from "./store";

/** Uygulamanın anlık görüntüsü; veri değişince ekran yenilenir. */
export const useStore = () => useSyncExternalStore(subscribe, getState, getState);
