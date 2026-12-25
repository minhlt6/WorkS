import { useState } from 'react';
import { View, type TextInputProps } from 'react-native';
import { IconButton, Input, useCopy } from '../../ui';

export function PasswordInput(props: TextInputProps & { invalid?: boolean }) {
  const [visible, setVisible] = useState(false);
  const c = useCopy();
  return (
    <View>
      <Input {...props} secureTextEntry={!visible} autoCapitalize="none" style={{ paddingRight: 46 }} />
      <View style={{ position: 'absolute', right: 4, top: 4 }}>
        <IconButton
          icon={visible ? 'eye-off' : 'eye'}
          label={visible ? c('hidePassword') : c('showPassword')}
          onPress={() => setVisible((v) => !v)}
        />
      </View>
    </View>
  );
}
