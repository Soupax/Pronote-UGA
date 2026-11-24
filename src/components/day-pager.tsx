import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const MOVE = { duration: 220 };

/** Pages qui glissent horizontalement. Seules la page affichée et ses deux voisines existent. */
export function DayPager({ keys, index, onIndex, render }: {
  keys: string[]; index: number; onIndex: (i: number) => void; render: (key: string) => ReactNode;
}) {
  const { width } = useWindowDimensions();
  const [base] = useState(index); // origine, pour garder de petites coordonnées
  const pos = useSharedValue(index); // position affichée, en pages
  const start = useSharedValue(index);
  const target = useRef(index);
  const last = keys.length - 1;

  const go = (i: number) => {
    target.current = i;
    pos.set(withTiming(i, MOVE));
    if (i !== index) onIndex(i);
  };

  // Jour choisi autrement que par un geste.
  useEffect(() => {
    if (target.current === index) return;
    const near = Math.abs(target.current - index) === 1;
    target.current = index;
    pos.set(near ? withTiming(index, MOVE) : index);
  }, [index, pos]);

  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-14, 14])
    .onStart(() => {
      start.set(pos.get());
    })
    .onUpdate((e) => {
      pos.set(Math.min(last, Math.max(0, start.get() - e.translationX / width)));
    })
    .onEnd((e) => {
      const from = Math.round(start.get());
      const moved = Math.abs(e.translationX) > width * 0.3 || Math.abs(e.velocityX) > 500;
      const step = moved ? (e.translationX < 0 ? 1 : -1) : 0;
      scheduleOnRN(go, Math.min(last, Math.max(0, from + step)));
    });

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: (base - pos.get()) * width }] }), [base, width]);

  return (
    <GestureHandlerRootView style={{ flex: 1, overflow: 'hidden' }}>
      <GestureDetector gesture={pan}>
        <View style={{ flex: 1 }} collapsable={false}>
          <Animated.View style={[StyleSheet.absoluteFill, slide]}>
            {[index - 1, index, index + 1].filter((i) => i >= 0 && i <= last).map((i) => (
              <View key={keys[i]} style={{ position: 'absolute', top: 0, bottom: 0, left: (i - base) * width, width }}>
                {render(keys[i])}
              </View>
            ))}
          </Animated.View>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}
