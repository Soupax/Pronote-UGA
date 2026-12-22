import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { BOOT } from '@/theme';

/** Rayons jaune citron façon splash Pronote : anneaux en fractions de la demi-diagonale de l'écran. */
const RINGS = [0.35, 0.52, 0.69, 0.86, 1.0];
const PER_RING = 20;
const RAYS = RINGS.flatMap((ring, ri) =>
  Array.from({ length: PER_RING }, (_, i) => ({
    angle: (i / PER_RING) * Math.PI * 2 + ri * 0.16,
    ring,
    len: 9 + ((i * 7 + ri * 11) % 15),
    w: 3,
  })),
);

const NATIVE = Platform.OS !== 'web';
const TOTAL = 2300; // ms avant le fondu de sortie
const FADE = 450;

/**
 * Écran de démarrage animé, reproduit d'après le boot de l'app Pronote officielle :
 * la marque jaune sur le vert du splash natif (raccord invisible), puis le vert s'efface,
 * les rayons jaillissent sur fond sombre, le cercle vert apparaît autour de la marque
 * et le wordmark se dévoile — le tout s'efface en fondu. Un appui passe l'animation.
 */
export function BootAnimation({ onDone }: { onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const fade = useRef(new Animated.Value(1)).current;
  const green = useRef(new Animated.Value(1)).current;
  const raysOpacity = useRef(new Animated.Value(0)).current;
  const raysScale = useRef(new Animated.Value(0.25)).current;
  const raysSpin = useRef(new Animated.Value(0)).current;
  const circleScale = useRef(new Animated.Value(0)).current;
  const markScale = useRef(new Animated.Value(1)).current;
  const wordOpacity = useRef(new Animated.Value(0)).current;
  const wordShift = useRef(new Animated.Value(14)).current;
  const dotOpacity = useRef(new Animated.Value(0.15)).current;
  const leaving = useRef(false);
  const loop = useRef<Animated.CompositeAnimation | null>(null);

  const finish = () => {
    if (leaving.current) return;
    leaving.current = true;
    Animated.timing(fade, { toValue: 0, duration: FADE, useNativeDriver: NATIVE }).start(() => onDone());
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(green, { toValue: 0, delay: 200, duration: 500, useNativeDriver: NATIVE }),
      Animated.timing(raysOpacity, { toValue: 1, delay: 250, duration: 350, useNativeDriver: NATIVE }),
      Animated.timing(raysScale, { toValue: 1, delay: 200, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
      Animated.timing(raysSpin, { toValue: 1, duration: TOTAL + FADE, easing: Easing.linear, useNativeDriver: NATIVE }),
      Animated.spring(circleScale, { toValue: 1, delay: 300, speed: 14, bounciness: 9, useNativeDriver: NATIVE }),
      Animated.timing(markScale, { toValue: 0.62, delay: 250, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(wordOpacity, { toValue: 1, delay: 650, duration: 350, useNativeDriver: NATIVE }),
      Animated.timing(wordShift, { toValue: 0, delay: 650, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
    ]).start();
    const pulse = setTimeout(() => {
      loop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(dotOpacity, { toValue: 1, duration: 450, useNativeDriver: NATIVE }),
          Animated.timing(dotOpacity, { toValue: 0.15, duration: 450, useNativeDriver: NATIVE }),
        ]),
      );
      loop.current.start();
    }, 900);
    const leave = setTimeout(finish, TOTAL);
    return () => {
      clearTimeout(pulse);
      clearTimeout(leave);
      loop.current?.stop();
    };
    // Les valeurs animées sont des refs stables : l'effet ne doit tourner qu'au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cx = width / 2;
  const cy = height / 2;
  const diag = Math.hypot(width, height) / 2;
  const spin = raysSpin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '22deg'] });

  return (
    <Pressable style={StyleSheet.absoluteFill} onPress={finish} accessibilityLabel="Passer l’animation de démarrage">
      <Animated.View style={[StyleSheet.absoluteFill, s.root, { opacity: fade }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: raysOpacity, transform: [{ scale: raysScale }, { rotate: spin }] }]}>
          {RAYS.map((ray, i) => {
            const r = ray.ring * diag;
            const x = cx + r * Math.cos(ray.angle);
            const y = cy + r * Math.sin(ray.angle);
            return (
              <View
                key={i}
                style={[
                  s.ray,
                  {
                    left: x - ray.w / 2,
                    top: y - ray.len / 2,
                    width: ray.w,
                    height: ray.len,
                    transform: [{ rotate: `${(ray.angle * 180) / Math.PI + 90}deg` }],
                  },
                ]}
              />
            );
          })}
        </Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: BOOT.splash, opacity: green }]} />
        <View pointerEvents="none" style={s.center}>
          <View style={s.logoBox}>
            <Animated.View style={[s.circle, { transform: [{ scale: circleScale }] }]} />
            <Animated.Image
              source={require('../../assets/images/splash-icon.png')}
              style={[s.mark, { transform: [{ scale: markScale }] }]}
              resizeMode="contain"
            />
          </View>
          <Animated.Text style={[s.word, { opacity: wordOpacity, transform: [{ translateY: wordShift }] }]}>PRONOTE UGA</Animated.Text>
          <Animated.View style={[s.dot, { opacity: dotOpacity }]} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: BOOT.bg },
  ray: { position: 'absolute', borderRadius: 2, backgroundColor: BOOT.ray },
  // paddingTop compense la hauteur du wordmark + point : le cercle reste centré à l'écran,
  // comme la marque du splash natif au moment du raccord.
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingTop: 90 },
  logoBox: { width: 132, height: 132, alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', width: 132, height: 132, borderRadius: 66, backgroundColor: BOOT.splash },
  mark: { width: 200, height: 200 },
  word: { marginTop: 26, color: BOOT.splash, fontSize: 34, fontWeight: '800', letterSpacing: 3 },
  dot: { marginTop: 20, width: 10, height: 10, borderRadius: 5, backgroundColor: BOOT.splash },
});
