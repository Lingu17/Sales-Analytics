import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;

// With a Convex deployment: live data and sign-in. Without one: a fully working demo on sample data.
const Root = convexUrl
  ? lazy(async () => {
      const [{ ConvexAuthProvider }, { ConvexReactClient }, { default: App }] = await Promise.all([
        import("@convex-dev/auth/react"),
        import("convex/react"),
        import("./App"),
      ]);
      const client = new ConvexReactClient(convexUrl);
      return { default: () => <ConvexAuthProvider client={client}><App /></ConvexAuthProvider> };
    })
  : lazy(() => import("./DemoApp"));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Root />
    </Suspense>
  </StrictMode>,
);
