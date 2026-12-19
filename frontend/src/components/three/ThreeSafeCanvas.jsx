import React, { useCallback, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";

let cachedWebGLSupport = null;

function checkWebGLSupportOnce() {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    cachedWebGLSupport = Boolean(gl);
    if (gl) {
      const loseExt = gl.getExtension("WEBGL_lose_context");
      if (loseExt) loseExt.loseContext();
    }
  } catch {
    cachedWebGLSupport = false;
  }
  return cachedWebGLSupport;
}

class WebGLErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("LifeLink 3D Canvas Error:", error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}

export default function ThreeSafeCanvas({
  children,
  fallback = null,
  className = "",
  camera = { position: [0, 0, 6], fov: 45 },
}) {
  const [supported] = useState(() => checkWebGLSupportOnce());
  const [contextLost, setContextLost] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);
  const [glCanvas, setGlCanvas] = useState(null);

  const handleCreated = useCallback(({ gl }) => {
    setGlCanvas(gl.domElement);
  }, []);

  useEffect(() => {
    if (!glCanvas) return;

    const onLost = (event) => {
      event.preventDefault();
      console.warn("WebGL context lost — attempting automatic recovery.");
      setContextLost(true);
    };

    const onRestored = () => {
      setContextLost(false);
    };

    glCanvas.addEventListener("webglcontextlost", onLost, false);
    glCanvas.addEventListener("webglcontextrestored", onRestored, false);

    return () => {
      glCanvas.removeEventListener("webglcontextlost", onLost, false);
      glCanvas.removeEventListener("webglcontextrestored", onRestored, false);
    };
  }, [glCanvas]);

  // If browser dropped the context, automatically retry remounting once shortly after
  useEffect(() => {
    if (!contextLost) return;
    const timer = setTimeout(() => {
      setContextLost(false);
      setCanvasKey((k) => k + 1);
    }, 600);
    return () => clearTimeout(timer);
  }, [contextLost]);

  if (!supported) {
    return fallback;
  }

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <div className={className} style={{ width: "100%", height: "100%", position: "relative" }}>
        {contextLost ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#040814] text-slate-300 text-xs gap-2">
            <span>Restoring 3D Medical City view...</span>
            <button
              type="button"
              onClick={() => {
                setContextLost(false);
                setCanvasKey((k) => k + 1);
              }}
              className="btn btn-teal text-xs py-1 px-3"
            >
              Reload 3D View
            </button>
          </div>
        ) : (
          <Canvas
            key={canvasKey}
            dpr={[1, 1.5]}
            camera={camera}
            onCreated={handleCreated}
            gl={{ antialias: true, alpha: false, powerPreference: "default" }}
          >
            <color attach="background" args={["#0b142c"]} />
            {children}
          </Canvas>
        )}
      </div>
    </WebGLErrorBoundary>
  );
}
