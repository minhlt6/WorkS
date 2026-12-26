import { useMemo, useState } from 'react';
import { Linking, Platform, Share, View } from 'react-native';
import {
  buildFamilyVoyageCardText,
  type FamilyVoyageCardInput,
} from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  Field,
  Input,
  Notice,
  radius,
  Row,
  space,
  T,
  useTheme,
} from '../../ui';

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export interface FamilyVoyageCardDialogProps {
  visible: boolean;
  onClose: () => void;
  seed: Omit<
    FamilyVoyageCardInput,
    'includeSalaryInfo' | 'bestCallWindowVi' | 'personalMessageVi'
  > & {
    defaultCallWindowVi?: string;
    defaultPersonalNoteVi?: string;
  };
}

export function FamilyVoyageCardDialog({
  visible,
  onClose,
  seed,
}: FamilyVoyageCardDialogProps) {
  const { language } = useI18n();
  const { color } = useTheme();
  const isVi = language === 'vi';

  // Mặc định TẮT mức lương để thuyền viên chủ động quyết định khi gửi vào nhóm gia đình
  const [includeSalaryInfo, setIncludeSalaryInfo] = useState(false);
  const [callWindowVi, setCallWindowVi] = useState(
    seed.defaultCallWindowVi ?? 'Khoảng 19:00–21:00 giờ VN (khi tàu có sóng / mạng vệ tinh)',
  );
  const [personalNoteVi, setPersonalNoteVi] = useState(
    seed.defaultPersonalNoteVi ?? 'Tàu có liên lạc ổn định, tới cảng hoặc tối rảnh sẽ nhắn về ngay cho cả nhà yên tâm!',
  );
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const cardText = useMemo(
    () =>
      buildFamilyVoyageCardText({
        ...seed,
        bestCallWindowVi: callWindowVi,
        personalMessageVi: personalNoteVi,
        includeSalaryInfo,
      }),
    [callWindowVi, includeSalaryInfo, personalNoteVi, seed],
  );

  const handleCopyForZalo = async () => {
    const ok = await copyTextSafe(cardText);
    if (ok) {
      setCopiedNotice(
        isVi
          ? 'Đã sao chép Phiếu thông tin chuyến đi! Bạn có thể mở Zalo dán gửi ngay cho vợ / bố mẹ.'
          : 'Copied Family Voyage Card! You can paste it directly into Zalo or Messenger.',
      );
    } else {
      await Share.share({ message: cardText }).catch(() => {});
    }
  };

  const handleNativeShare = async () => {
    try {
      await Share.share({ message: cardText });
    } catch {
      await handleCopyForZalo();
    }
  };

  const handleOpenZalo = async () => {
    await copyTextSafe(cardText);
    setCopiedNotice(
      isVi
        ? 'Đã sao chép nội dung phiếu vào bộ nhớ tạm để dán vào Zalo!'
        : 'Copied card text to clipboard for Zalo!',
    );
    const url = 'https://chat.zalo.me';
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      await Linking.openURL(url).catch(() => {});
    }
  };

  return (
    <Dialog
      visible={visible}
      title={isVi ? 'Phiếu Thông Tin Chuyến Đi gửi Người Nhà' : 'Family Voyage Info Card'}
      sub={
        isVi
          ? 'Ngôn ngữ bình dân, ấm áp, bỏ thuật ngữ kỹ thuật để người thân ở nhà nắm rõ lịch tàu & đầu mối liên hệ bờ.'
          : 'Plain, warm voyage summary with shore emergency contact for family members at home.'
      }
      width={660}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={isVi ? 'Đóng' : 'Close'} onPress={onClose} />
          <Button
            kind="secondary"
            icon="share-2"
            label={isVi ? 'Chia sẻ nhanh' : 'Share'}
            onPress={() => void handleNativeShare()}
          />
          <Button
            testID="family-card-copy-zalo-btn"
            icon="copy"
            label={isVi ? 'Sao chép gửi Zalo' : 'Copy for Zalo'}
            onPress={() => void handleCopyForZalo()}
          />
          <Button
            kind="secondary"
            icon="message-circle"
            label={isVi ? 'Mở Zalo' : 'Open Zalo'}
            onPress={() => void handleOpenZalo()}
          />
        </>
      }
    >
      {copiedNotice && <Notice tone="ok">{copiedNotice}</Notice>}

      <View
        testID="family-voyage-card-preview"
        style={{
          padding: space.lg,
          borderRadius: radius.lg,
          backgroundColor: color.sandBg,
          borderWidth: 1.5,
          borderColor: color.sand,
          gap: space.sm,
        }}
      >
        <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
          <Badge
            tone="sand"
            icon="heart"
            label={isVi ? 'Bản xem trước gửi Gia đình' : 'Family Card Preview'}
          />
          <Badge
            tone={includeSalaryInfo ? 'primary' : 'ok'}
            icon={includeSalaryInfo ? 'eye' : 'eye-off'}
            label={
              includeSalaryInfo
                ? isVi
                  ? 'Đang hiện thông tin lương'
                  : 'Salary visible'
                : isVi
                  ? 'Mặc định đã ẩn mức lương'
                  : 'Salary hidden by default'
            }
          />
        </Row>
        <T
          style={{
            lineHeight: 23,
            color: color.ink,
          }}
        >
          {cardText}
        </T>
      </View>

      <Checkbox
        testID="family-card-salary-toggle"
        checked={includeSalaryInfo}
        onToggle={() => setIncludeSalaryInfo((v) => !v)}
        label={
          isVi
            ? 'Bật dòng thông tin mức lương thỏa thuận trên phiếu (mặc định tắt để giữ riêng tư)'
            : 'Include agreed salary line on card (off by default for privacy)'
        }
      />

      <Field label={isVi ? 'Khung giờ tiện nhắn / gọi về nhà' : 'Best time window to call home'}>
        <Input
          value={callWindowVi}
          onChangeText={setCallWindowVi}
          placeholder="Khoảng 19:00–21:00 giờ VN (khi có sóng)"
        />
      </Field>

      <Field label={isVi ? 'Lời nhắn riêng gửi vợ / bố mẹ' : 'Personal note to family'}>
        <Input
          multiline
          style={{ minHeight: 72 }}
          value={personalNoteVi}
          onChangeText={setPersonalNoteVi}
        />
      </Field>
    </Dialog>
  );
}
