import React from 'react';
import { Canvas } from '@react-three/fiber';
import VisualizationScene from './VisualizationScene.jsx';

export default function VizCanvas({ yearRows, highlight }) {
  return (
    <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
      <color attach="background" args={['#f2f0eb']} />
      <VisualizationScene yearRows={yearRows} highlight={highlight} />
    </Canvas>
  );
}
