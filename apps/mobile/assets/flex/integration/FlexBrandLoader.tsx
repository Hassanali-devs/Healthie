import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, View } from 'react-native';
import LottieView from 'lottie-react-native';
// Put this file in assets/flex/integration or update the relative asset paths.
export default function FlexBrandLoader({ loading = true }: { loading?: boolean }) {
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(v => { if (active) setReduce(v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => { active = false; sub.remove(); };
  }, []);
  if (!loading) return null;
  return <View accessibilityRole="progressbar" accessibilityLabel="Loading FLEX" style={{width: 112, height: 112, alignItems: 'center', justifyContent: 'center'}}>
    {reduce ? <Image source={require('../branding/logos/monogram-lime.png')} style={{width: 78, height: 78}} resizeMode="contain" /> : <LottieView source={require('../animations/logo-pulse.json')} autoPlay loop style={{width:112,height:112}} />}
  </View>;
}
