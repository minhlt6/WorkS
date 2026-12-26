import { useState } from 'react';
import { View } from 'react-native';
import type { SeafarerCvDocument } from '@crewlink/maritime-constants';
import { radius, useTheme } from '../../ui';
import { CvPaper, PAPER_WIDTH } from './CvPaper';

/** Thu phóng tờ CV vừa bề ngang khung. Giữ nền giấy trắng #FFFFFF để chuẩn in ấn A4 ngay cả ở chế độ Tối. */
export function CvPreview({ cv, height }: { cv: SeafarerCvDocument; height?: number }) {
  const { color } = useTheme();
  const [width, setWidth] = useState(0);
  const [paperHeight, setPaperHeight] = useState(0);
  const scale = Math.min(1, width / PAPER_WIDTH);
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        alignSelf: 'stretch',
        maxWidth: PAPER_WIDTH,
        height: height ?? paperHeight * scale,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: color.line,
        borderRadius: radius.sm,
        backgroundColor: '#FFFFFF',
      }}
    >
      <View
        onLayout={(e) => setPaperHeight(e.nativeEvent.layout.height)}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: PAPER_WIDTH,
          opacity: width > 0 ? 1 : 0,
          transformOrigin: 'top left',
          transform: [{ scale: scale || 1 }],
        }}
      >
        <CvPaper cv={cv} />
      </View>
    </View>
  );
}
