import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    position: 'absolute',
  },
  heartWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBody: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  heartLobeTop: {
    position: 'absolute',
  },
  heartLobeRight: {
    position: 'absolute',
  },
  chatBubble: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatLines: {
    gap: 2.5,
  },
  chatLine: {
    borderRadius: 2,
  },
  shieldOuter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBox: {
    gap: 4,
  },
  filterRow: {
    height: 5,
    justifyContent: 'center',
  },
  filterLine: {
    width: '100%',
    borderRadius: 2,
  },
  filterKnob: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
  },
});
