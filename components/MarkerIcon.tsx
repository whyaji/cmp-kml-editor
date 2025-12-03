import { DivIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css'; // Make sure you have this for proper rendering

export function createDefaultMarker() {
  return new DivIcon({
    className: 'custom-marker default-marker',
    html: `
          <div style="
            width: 32px;
            height: 32px;
            background: #3388ff;
            border: 4px solid white;
            border-radius: 50% 50% 50% 0;
            box-shadow: 0 4px 12px rgba(0,0,0,0.25);
            transform: rotate(-45deg);
            position: relative;
            animation: pulse 2s infinite;
          ">
            <div style="
              width: 10px;
              height: 10px;
              background: white;
              border-radius: 50%;
              position: absolute;
              top: 7px;
              left: 7px;
            "></div>
          </div>
        `,
    iconSize: [28, 28],
    iconAnchor: [18, 39], // Pointy tip at bottom center
    popupAnchor: [0, -32],
  });
}

export function createSelectedMarker() {
  return new DivIcon({
    className: 'custom-marker selected-marker',
    html: `
          <div style="
            width: 32px;
            height: 32px;
            background: #ff3b30;
            border: 5px solid white;
            border-radius: 50% 50% 50% 0;
            box-shadow: 0 0 0 4px rgba(255,59,48,0.4), 0 6px 16px rgba(0,0,0,0.3);
            transform: rotate(-45deg);
            position: relative;
            animation: bounce 1.5s infinite;
          ">
            <div style="
              width: 10px;
              height: 10px;
              background: white;
              border-radius: 50%;
              position: absolute;
              top: 6px;
              left: 6px;
            "></div>
          </div>
        `,
    iconSize: [28, 28],
    iconAnchor: [18, 39], // Pointy tip at bottom center
    popupAnchor: [0, -32],
  });
}

export function createBlockLabel(blockName: string) {
  return new DivIcon({
    className: 'block-name-label',
    html: `<div style="
          background: rgba(255, 255, 255, 0.95);
          border: 2px solid #3388ff;
          border-radius: 8px;
          padding: 6px 12px;
          font-weight: 600;
          font-size: 14px;
          color: #3388ff;
          white-space: nowrap;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          text-align: center;
          transform: translate(-50%, -50%);
          display: inline-block;
        ">${blockName}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}
