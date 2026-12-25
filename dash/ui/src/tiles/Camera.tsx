import { Feed } from './Feed';

export default function Camera() {
  return <div className="vision"><Feed from="camera" name="Camera" waiting={<p>After building your VisionPortal, add<br /><code>KDashCamera.show(portal);</code></p>} /></div>;
}
