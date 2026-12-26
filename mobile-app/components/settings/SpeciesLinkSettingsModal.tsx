import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Linking } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconAction } from '@/components/ui/IconAction';
import { ModalFooter } from '@/components/ui/ModalFooter';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { TextField } from '@/components/ui/TextField';
import { spacing } from '@/constants/tokens';
import { APIKeyManager } from '@/core/species-catalog/api-key-manager';
import {
  checkSpeciesLinkApiKeyValidity,
  SpeciesLinkApiKeyValidation,
} from '@/core/species-catalog/specieslink';
import { useI18n } from '@/contexts/i18n-context';
import { useTokens } from '@/hooks/use-tokens';

interface SpeciesLinkSettingsModalProps {
  visible: boolean;
  onDismiss: () => void;
}

export const SpeciesLinkSettingsModal: React.FC<SpeciesLinkSettingsModalProps> = ({
  visible,
  onDismiss,
}) => {
  const tokens = useTokens();
  const { t } = useI18n();

  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [isConfigured, setIsConfigured] = useState(false);
  const [validating, setValidating] = useState(false);
  const [removeConfirmVisible, setRemoveConfirmVisible] = useState(false);
  const [infoDialog, setInfoDialog] = useState<{ title: string; message: string } | null>(null);

  const alert = (title: string, message: string) => setInfoDialog({ title, message });

  const invalidReasonMessage = (result: Extract<SpeciesLinkApiKeyValidation, { valid: false }>) => {
    switch (result.reason) {
      case 'invalid_key':
        return t('species.invalidOrExpiredKey');
      case 'rate_limited':
        return t('species.rateLimitExceeded');
      default:
        return t('species.searchError');
    }
  };

  useEffect(() => {
    const loadApiKey = async () => {
      try {
        const existingKey = await APIKeyManager.getSpeciesLinkApiKey();
        if (existingKey) {
          setApiKey(existingKey);
          setIsConfigured(true);
        }
      } catch (error) {
        console.error('Error loading SpeciesLink API key:', error);
      }
    };

    if (visible) {
      loadApiKey();
    }
  }, [visible]);

  const handleValidateApiKey = async () => {
    if (!apiKey.trim()) {
      alert(t('species.warning'), t('species.enterValidApiKey'));
      return;
    }

    try {
      setValidating(true);
      const result = await checkSpeciesLinkApiKeyValidity(apiKey.trim());

      if (result.valid) {
        alert(t('species.success'), t('species.apiKeyValidated'));
      } else {
        alert(t('species.warning'), invalidReasonMessage(result));
      }
    } finally {
      setValidating(false);
    }
  };

  const handleSaveApiKey = async () => {
    if (!apiKey.trim()) {
      alert(t('species.warning'), t('species.enterApiKey'));
      return;
    }

    try {
      setLoading(true);
      const result = await checkSpeciesLinkApiKeyValidity(apiKey.trim());

      if (!result.valid) {
        alert(t('species.warning'), invalidReasonMessage(result));
        return;
      }

      await APIKeyManager.setSpeciesLinkApiKey(apiKey.trim());
      setIsConfigured(true);
      alert(t('species.success'), t('species.apiKeySaved'));
    } catch {
      alert(t('species.warning'), t('species.saveFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveApiKey = () => {
    setRemoveConfirmVisible(true);
  };

  const confirmRemoveApiKey = async () => {
    setRemoveConfirmVisible(false);
    try {
      setLoading(true);
      await APIKeyManager.removeSpeciesLinkApiKey();
      setApiKey('');
      setIsConfigured(false);
      alert(t('species.success'), t('species.apiKeyRemoved'));
    } catch {
      alert(t('species.warning'), t('species.removeKeyFailed'));
    } finally {
      setLoading(false);
    }
  };

  const statusColor = isConfigured ? 'success' : 'danger';

  // The confirmation and the notice come after the form, so they open on top of it.
  return (
    <>
      <ModalSheet
        visible={visible}
        title={t('species.speciesLinkIntegration')}
        onDismiss={onDismiss}
        footer={<ModalFooter variant="confirm" cancel={{ label: t('common.close'), onPress: onDismiss }} />}
      >
        <AppText color="textSecondary">{t('species.speciesLinkDescription')}</AppText>

        {/* Status */}
        <View style={styles.group}>
          <AppText variant="smallBold" color="primarySoft">
            {t('species.configStatus').toUpperCase()}
          </AppText>
          <View style={styles.status}>
            <MaterialCommunityIcons
              name={isConfigured ? 'check-circle' : 'alert-circle'}
              size={20}
              color={tokens[statusColor]}
            />
            <AppText variant="smallBold" color={statusColor}>
              {isConfigured ? t('species.configured') : t('species.notConfigured')}
            </AppText>
          </View>
        </View>

        {/* API Key Input */}
        <View style={styles.group}>
          <AppText variant="smallBold" color="primarySoft">
            {t('species.apiKeyTitle').toUpperCase()}
          </AppText>
          <View style={styles.inputRow}>
            <View style={styles.flex}>
              <TextField
                label={t('species.pasteApiKey')}
                value={apiKey}
                onChangeText={setApiKey}
                secureTextEntry={!apiKey || apiKey.length === 0}
                editable={!loading && !validating}
                placeholder={t('species.apiKeyExample')}
                action={
                  apiKey
                    ? {
                        icon: 'close-circle-outline',
                        accessibilityLabel: t('common.clear'),
                        onPress: () => setApiKey(''),
                      }
                    : undefined
                }
              />
            </View>
            {isConfigured && (
              <IconAction
                icon="delete-outline"
                iconSize={24}
                color="danger"
                accessibilityLabel={t('common.delete')}
                onPress={handleRemoveApiKey}
                disabled={loading}
              />
            )}
          </View>
          <AppText variant="small" color="textSecondary">
            {t('species.securityNote')}
          </AppText>
        </View>

        {/* How to get key */}
        <View style={styles.group}>
          <AppText variant="smallBold" color="primarySoft">
            {t('species.howToGetApiKey').toUpperCase()}
          </AppText>
          <Card>
            <AppText variant="small" color="textSecondary">
              {'1. '}{t('species.apiKeyStep1')}{': '}
              <AppText
                variant="small"
                color="primarySoft"
                style={styles.link}
                onPress={() => Linking.openURL('https://specieslink.net/aut/profile/apikeys')}
              >
                specieslink.net/aut/profile/apikeys
              </AppText>
              {'\n2. '}{t('species.apiKeyStep2')}
              {'\n3. '}{t('species.apiKeyStep3')}
              {'\n4. '}{t('species.apiKeyStep4')}
              {'\n5. '}{t('species.apiKeyStep5')}
              {'\n6. '}{t('species.apiKeyStep6')}
              {'\n7. '}{t('species.apiKeyStep7')}
            </AppText>
          </Card>
        </View>

        {/* Actions */}
        <View style={styles.buttonRow}>
          <Button
            variant="secondary"
            icon="check-circle-outline"
            label={t('species.validateKey')}
            onPress={handleValidateApiKey}
            busy={validating}
            disabled={!apiKey.trim() || loading}
            style={styles.flex}
          />
          <Button
            icon="content-save-outline"
            label={t('species.saveKey')}
            onPress={handleSaveApiKey}
            busy={loading}
            disabled={!apiKey.trim() || validating}
            style={styles.flex}
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={removeConfirmVisible}
        title={t('species.confirmRemoval')}
        onDismiss={() => setRemoveConfirmVisible(false)}
        footer={
          <ModalFooter
            variant="confirm"
            confirm={{ label: t('common.remove'), onPress: confirmRemoveApiKey, destructive: true }}
            cancel={{ label: t('common.cancel'), onPress: () => setRemoveConfirmVisible(false) }}
          />
        }
      >
        <AppText color="textSecondary">{t('species.confirmRemovalMessage')}</AppText>
      </ModalSheet>

      <ModalSheet
        visible={infoDialog !== null}
        title={infoDialog?.title ?? ''}
        onDismiss={() => setInfoDialog(null)}
        footer={<ModalFooter variant="confirm" confirm={{ label: 'OK', onPress: () => setInfoDialog(null) }} />}
      >
        <AppText color="textSecondary">{infoDialog?.message}</AppText>
      </ModalSheet>
    </>
  );
};

const styles = StyleSheet.create({
  group: {
    gap: spacing.two,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.two,
  },
  inputRow: {
    flexDirection: 'row',
    // The button lines up with the box, below the label.
    alignItems: 'flex-end',
    gap: spacing.one,
  },
  link: {
    textDecorationLine: 'underline',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.two,
  },
  flex: {
    flex: 1,
  },
});
