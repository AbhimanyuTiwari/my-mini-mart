import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  spin: THREE.Vector3;
  scaleStart: number;
}

const sharedGeoBox = new THREE.BoxGeometry(0.18, 0.18, 0.18);
const sharedGeoSphere = new THREE.SphereGeometry(0.11, 8, 8);
const sharedGeoCoin = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 10);
const MAX_PARTICLES = 140;

export class ParticleSystem {
  public readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private materialCache = new Map<string, THREE.MeshStandardMaterial>();

  private getMaterial(color: string, shape: 'sphere' | 'box' | 'coin'): THREE.MeshStandardMaterial {
    const key = `${shape}_${color}`;
    let mat = this.materialCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness: shape === 'coin' ? 0.2 : 0.45,
        metalness: shape === 'coin' ? 0.75 : 0.05,
        emissive: shape === 'coin' ? '#b45309' : '#000000',
        emissiveIntensity: shape === 'coin' ? 0.25 : 0,
      });
      this.materialCache.set(key, mat);
    }
    return mat;
  }

  burst(
    pos: THREE.Vector3,
    color: string,
    count = 10,
    speed = 4.2,
    shape: 'sphere' | 'box' | 'coin' = 'sphere'
  ): void {
    const mat = this.getMaterial(color, shape);
    const geo =
      shape === 'coin' ? sharedGeoCoin : shape === 'box' ? sharedGeoBox : sharedGeoSphere;

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        const oldest = this.particles.shift();
        if (oldest) this.group.remove(oldest.mesh);
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.65);
      const vel = new THREE.Vector3(
        Math.cos(angle) * spd * 0.65,
        2.5 + Math.random() * spd * 0.85,
        Math.sin(angle) * spd * 0.65
      );
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        gravity: 11,
        spin: new THREE.Vector3(
          Math.random() * 8,
          Math.random() * 8,
          Math.random() * 8
        ),
        scaleStart: 0.8 + Math.random() * 0.6,
      });
    }
  }

  stepDust(pos: THREE.Vector3): void {
    if (this.particles.length >= MAX_PARTICLES) return;
    const mat = this.getMaterial('#efe5d0', 'sphere');
    const mesh = new THREE.Mesh(sharedGeoSphere, mat);
    mesh.position.set(
      pos.x + (Math.random() - 0.5) * 0.28,
      0.08,
      pos.z + (Math.random() - 0.5) * 0.28
    );
    this.group.add(mesh);
    this.particles.push({
      mesh,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.7 + Math.random() * 0.5, (Math.random() - 0.5) * 0.9),
      life: 0,
      maxLife: 0.28 + Math.random() * 0.14,
      gravity: 1.5,
      spin: new THREE.Vector3(0, 0, 0),
      scaleStart: 0.75 + Math.random() * 0.35,
    });
  }

  confetti(pos: THREE.Vector3, count = 20): void {
    const colors = ['#facc15', '#ef4444', '#22c55e', '#38bdf8', '#a855f7', '#fb923c'];
    for (let i = 0; i < count; i++) {
      this.burst(
        pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0, (Math.random() - 0.5) * 1.4)),
        colors[i % colors.length],
        1,
        5.5,
        'box'
      );
    }
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;
      const t = 1 - p.life / p.maxLife;
      const s = p.scaleStart * Math.max(0.01, t);
      p.mesh.scale.setScalar(s);
    }
  }

  clear(): void {
    for (const p of this.particles) {
      this.group.remove(p.mesh);
    }
    this.particles = [];
  }
}
