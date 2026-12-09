import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Image, ScrollView, Modal, Platform, Alert,
} from 'react-native';
import { useStore } from '../store/useStore';
import { Screen } from '../App';

interface Props {
  navegar: (s: Screen) => void;
}

function confirmar(mensagem: string): boolean {
  if (Platform.OS === 'web') return window.confirm(mensagem);
  return true;
}

function alertar(mensagem: string) {
  if (Platform.OS === 'web') window.alert(mensagem);
}

export default function HomeScreen({ navegar }: Props) {
  const [nome, setNome] = useState('');
  const [mulher, setMulher] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalEditarTimeVisible, setModalEditarTimeVisible] = useState(false);
  const [modalRegrasVisible, setModalRegrasVisible] = useState(false);
  const [qtdJogadores, setQtdJogadores] = useState('');
  const [qtdEditar, setQtdEditar] = useState('');
  const [regraCongelar, setRegraCongelar] = useState(true);
  const [regraSenha, setRegraSenha] = useState(true);
  const [regraMulher, setRegraMulher] = useState(false);
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [editCongelar, setEditCongelar] = useState(true);
  const [editSenha, setEditSenha] = useState(true);
  const [editMulher, setEditMulher] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');
  const {
    jogadores, adicionarJogador, peladaIniciada, iniciarPelada,
    remontarTimes, regras, atualizarRegras, validarSenha,
  } = useStore();

  const logoSource = Platform.OS === 'web'
    ? { uri: 'https://alissonlaio.github.io/matchpoint-rn/assets/assets/logo.64dbe0f48b90f5dc0d6fa048b1d0da9b.png' }
    : require('../assets/logo.png');

  const incluir = () => {
    adicionarJogador(nome.trim(), mulher);
    setNome('');
    setMulher(false);
  };

  const handleAdicionarJogador = () => {
    if (!nome.trim()) { alertar('Digite o nome do jogador.'); return; }
    if (Platform.OS === 'web') {
      if (confirmar(`Adicionar "${nome.trim()}" à lista?`)) incluir();
    } else {
      Alert.alert('Confirmar', `Adicionar "${nome.trim()}" à lista?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Adicionar', onPress: incluir },
      ]);
    }
  };

  const fecharModalPelada = () => {
    setModalVisible(false);
    setQtdJogadores('');
    setSenha('');
    setConfirmarSenha('');
    setRegraCongelar(true);
    setRegraSenha(true);
    setRegraMulher(false);
  };

  const handleIniciarPelada = () => {
    const qtd = parseInt(qtdJogadores);
    if (isNaN(qtd) || qtd < 2 || qtd > 6) { alertar('Digite um número entre 2 e 6.'); return; }
    if (jogadores.length < qtd * 2) { alertar(`Você precisa de pelo menos ${qtd * 2} jogadores para montar 2 times.`); return; }
    if (regraSenha) {
      if (senha.length < 4) { alertar('A senha deve ter pelo menos 4 caracteres.'); return; }
      if (senha !== confirmarSenha) { alertar('As senhas não coincidem.'); return; }
    }
    iniciarPelada(
      qtd,
      { congelar: regraCongelar, senha: regraSenha, mulher: regraMulher },
      regraSenha ? senha : null,
    );
    fecharModalPelada();
    navegar('pelada');
  };

  const handleEditarTime = () => {
    const qtd = parseInt(qtdEditar);
    if (isNaN(qtd) || qtd < 2 || qtd > 6) { alertar('Digite um número entre 2 e 6.'); return; }
    if (jogadores.length < qtd * 2) { alertar(`Você precisa de pelo menos ${qtd * 2} jogadores para montar 2 times.`); return; }
    if (confirmar(`Remontar todos os times com ${qtd} jogadores por time?`)) {
      remontarTimes(qtd); setModalEditarTimeVisible(false); setQtdEditar(''); navegar('pelada');
    }
  };

  const abrirModalRegras = () => {
    setEditCongelar(regras.congelar);
    setEditSenha(regras.senha);
    setEditMulher(regras.mulher);
    setSenhaAtual('');
    setNovaSenha('');
    setConfirmarNovaSenha('');
    setModalRegrasVisible(true);
  };

  const handleSalvarRegras = () => {
    if (regras.senha && !validarSenha(senhaAtual)) { alertar('Senha atual incorreta.'); return; }
    const definirSenha = editSenha && (!regras.senha || novaSenha.length > 0);
    if (definirSenha) {
      if (novaSenha.length < 4) { alertar('A senha deve ter pelo menos 4 caracteres.'); return; }
      if (novaSenha !== confirmarNovaSenha) { alertar('As senhas não coincidem.'); return; }
    }
    atualizarRegras(
      { congelar: editCongelar, senha: editSenha, mulher: editMulher },
      definirSenha ? novaSenha : null,
    );
    setModalRegrasVisible(false);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>MatchPoint V.P</Text>
        <TouchableOpacity style={styles.rankingBtn} onPress={() => navegar('ranking')}>
          <Text style={styles.rankingBtnText}>📊</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.logoContainer}>
        <Image source={logoSource} style={styles.logo} resizeMode="contain" />
      </View>

      <Text style={styles.label}>Nome do Jogador</Text>
      <View style={styles.inputRow}>
        <TextInput
          style={[styles.input, styles.inputFlex]} placeholder="Digite o nome..."
          placeholderTextColor="#3a5070" value={nome}
          onChangeText={setNome} onSubmitEditing={handleAdicionarJogador}
        />
        <TouchableOpacity
          style={[styles.btnMulher, mulher && styles.btnMulherAtivo]}
          onPress={() => setMulher(!mulher)}
        >
          <Text style={styles.btnMulherText}>⭐</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.dicaMulher}>
        {mulher ? '⭐ Será cadastrada como mulher' : 'Toque na ⭐ para cadastrar uma mulher'}
      </Text>

      <TouchableOpacity style={styles.btnAdicionar} onPress={handleAdicionarJogador}>
        <Text style={styles.btnAdicionarText}>✓  Adicionar Jogador</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.btnLista} onPress={() => navegar('lista')}>
        <Text style={styles.btnListaText}>☰  Lista ({jogadores.length})</Text>
      </TouchableOpacity>

      {peladaIniciada && (
        <>
          <TouchableOpacity style={styles.btnEditarTime} onPress={() => setModalEditarTimeVisible(true)}>
            <Text style={styles.btnEditarTimeText}>✏️  Editar Nº de Jogadores por Time</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnEditarTime} onPress={abrirModalRegras}>
            <Text style={styles.btnEditarTimeText}>⚙️  Editar regras da pelada</Text>
          </TouchableOpacity>
        </>
      )}

      <TouchableOpacity style={styles.btnPelada} onPress={() => peladaIniciada ? navegar('pelada') : setModalVisible(true)}>
        <Text style={styles.btnPeladaText}>{peladaIniciada ? '▶  Continuar Pelada' : '⚽  Iniciar Pelada'}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.btnCampeonato} onPress={() => navegar('campeonato')}>
        <Text style={styles.btnCampeonatoText}>🏆  Modo Campeonato</Text>
      </TouchableOpacity>

      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <ScrollView style={styles.modalScroll}>
              <Text style={styles.modalTitle}>Iniciar Pelada</Text>

              <Text style={styles.modalLabel}>Nº Jogadores por Time</Text>
              <TextInput style={styles.modalInput} placeholder="Ex: 4" placeholderTextColor="#3a5070"
                keyboardType="numeric" value={qtdJogadores} onChangeText={setQtdJogadores} />

              <Text style={styles.modalLabel}>Regras desta pelada</Text>

              <TouchableOpacity
                style={[styles.toggleLinha, regraCongelar && styles.toggleLinhaAtivo]}
                onPress={() => setRegraCongelar(!regraCongelar)}
              >
                <Text style={styles.toggleTexto}>{regraCongelar ? '✅ ' : '⬜ '}Congelar time com 2 vitórias seguidas</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.toggleLinha, regraSenha && styles.toggleLinhaAtivo]}
                onPress={() => setRegraSenha(!regraSenha)}
              >
                <Text style={styles.toggleTexto}>{regraSenha ? '✅ ' : '⬜ '}Senha de admin</Text>
              </TouchableOpacity>

              {regraSenha && (
                <>
                  <TextInput style={styles.modalInput} placeholder="Digite a senha..." placeholderTextColor="#3a5070"
                    secureTextEntry value={senha} onChangeText={setSenha} />
                  <TextInput style={styles.modalInput} placeholder="Confirme a senha..." placeholderTextColor="#3a5070"
                    secureTextEntry value={confirmarSenha} onChangeText={setConfirmarSenha} />
                  <Text style={styles.modalAviso}>
                    🔒 Guarde a senha! Ela será necessária para editar, substituir ou remover jogadores durante a pelada.
                  </Text>
                </>
              )}

              <TouchableOpacity
                style={[styles.toggleLinha, regraMulher && styles.toggleLinhaAtivo]}
                onPress={() => setRegraMulher(!regraMulher)}
              >
                <Text style={styles.toggleTexto}>{regraMulher ? '✅ ' : '⬜ '}Pelo menos 1 mulher por time ⭐</Text>
              </TouchableOpacity>

              <Text style={styles.dicaRegras}>Dá para editar as regras depois, pelo botão "Editar regras da pelada".</Text>

              <View style={styles.modalBtns}>
                <TouchableOpacity style={styles.modalBtnSalvar} onPress={handleIniciarPelada}>
                  <Text style={styles.modalBtnSalvarText}>Iniciar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalBtnCancelar} onPress={fecharModalPelada}>
                  <Text style={styles.modalBtnCancelarText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={modalEditarTimeVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Editar Nº de Jogadores por Time</Text>
            <Text style={styles.modalAviso}>⚠️ Os times serão remontados. As vitórias dos jogadores serão mantidas.</Text>
            <TextInput style={styles.modalInput} placeholder="Ex: 4" placeholderTextColor="#3a5070"
              keyboardType="numeric" value={qtdEditar} onChangeText={setQtdEditar} />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalBtnSalvar} onPress={handleEditarTime}>
                <Text style={styles.modalBtnSalvarText}>Remontar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnCancelar} onPress={() => setModalEditarTimeVisible(false)}>
                <Text style={styles.modalBtnCancelarText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={modalRegrasVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <ScrollView style={styles.modalScroll}>
              <Text style={styles.modalTitle}>Editar regras</Text>

              {regras.senha && (
                <>
                  <Text style={styles.modalLabel}>Senha atual do admin</Text>
                  <TextInput style={styles.modalInput} placeholder="Digite a senha atual..." placeholderTextColor="#3a5070"
                    secureTextEntry value={senhaAtual} onChangeText={setSenhaAtual} />
                </>
              )}

              <TouchableOpacity
                style={[styles.toggleLinha, editCongelar && styles.toggleLinhaAtivo]}
                onPress={() => setEditCongelar(!editCongelar)}
              >
                <Text style={styles.toggleTexto}>{editCongelar ? '✅ ' : '⬜ '}Congelar time com 2 vitórias seguidas</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.toggleLinha, editSenha && styles.toggleLinhaAtivo]}
                onPress={() => setEditSenha(!editSenha)}
              >
                <Text style={styles.toggleTexto}>{editSenha ? '✅ ' : '⬜ '}Senha de admin</Text>
              </TouchableOpacity>

              {editSenha && (
                <>
                  <TextInput style={styles.modalInput}
                    placeholder={regras.senha ? 'Nova senha (deixe vazio para manter)...' : 'Digite a senha...'}
                    placeholderTextColor="#3a5070" secureTextEntry value={novaSenha} onChangeText={setNovaSenha} />
                  {(novaSenha.length > 0 || !regras.senha) && (
                    <TextInput style={styles.modalInput} placeholder="Confirme a senha..." placeholderTextColor="#3a5070"
                      secureTextEntry value={confirmarNovaSenha} onChangeText={setConfirmarNovaSenha} />
                  )}
                </>
              )}

              <TouchableOpacity
                style={[styles.toggleLinha, editMulher && styles.toggleLinhaAtivo]}
                onPress={() => setEditMulher(!editMulher)}
              >
                <Text style={styles.toggleTexto}>{editMulher ? '✅ ' : '⬜ '}Pelo menos 1 mulher por time ⭐</Text>
              </TouchableOpacity>

              <Text style={styles.dicaRegras}>Ao salvar, o contador de "Desfazer" é zerado.</Text>

              <View style={styles.modalBtns}>
                <TouchableOpacity style={styles.modalBtnSalvar} onPress={handleSalvarRegras}>
                  <Text style={styles.modalBtnSalvarText}>Salvar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalBtnCancelar} onPress={() => setModalRegrasVisible(false)}>
                  <Text style={styles.modalBtnCancelarText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050d1a' },
  content: { paddingBottom: 40 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', backgroundColor: '#071020',
    paddingHorizontal: 16, paddingTop: 48, paddingBottom: 12,
    borderBottomWidth: 2, borderBottomColor: '#f5c000',
  },
  headerTitle: { color: '#f5c000', fontSize: 18, fontWeight: 'bold', letterSpacing: 1 },
  rankingBtn: { backgroundColor: '#f5c000', width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  rankingBtnText: { fontSize: 20 },
  logoContainer: { alignItems: 'center', marginVertical: 24 },
  logo: { width: 220, height: 220 },
  label: { color: '#f5c000', fontWeight: 'bold', fontSize: 15, marginHorizontal: 16, marginBottom: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, gap: 8, marginBottom: 6 },
  input: { backgroundColor: '#0c1a35', borderRadius: 10, borderWidth: 1, borderColor: '#1a3a6e', color: '#fff', fontSize: 15, paddingHorizontal: 16, paddingVertical: 14 },
  inputFlex: { flex: 1 },
  btnMulher: { width: 52, height: 52, borderRadius: 10, borderWidth: 1, borderColor: '#1a3a6e', backgroundColor: '#0c1a35', justifyContent: 'center', alignItems: 'center', opacity: 0.5 },
  btnMulherAtivo: { borderColor: '#f5c000', backgroundColor: 'rgba(245,192,0,0.15)', opacity: 1 },
  btnMulherText: { fontSize: 22 },
  dicaMulher: { color: '#3a5070', fontSize: 12, marginHorizontal: 16, marginBottom: 14 },
  btnAdicionar: { backgroundColor: '#00c853', borderRadius: 10, marginHorizontal: 16, paddingVertical: 16, alignItems: 'center', marginBottom: 12 },
  btnAdicionarText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  btnLista: { backgroundColor: '#0c1a35', borderRadius: 10, marginHorizontal: 16, paddingVertical: 16, alignItems: 'center', marginBottom: 12, borderWidth: 1, borderColor: '#1a3a6e' },
  btnListaText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  btnEditarTime: { borderRadius: 10, marginHorizontal: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: '#0066ff', marginBottom: 12 },
  btnEditarTimeText: { color: '#0066ff', fontWeight: 'bold', fontSize: 16 },
  btnPelada: { borderRadius: 10, marginHorizontal: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 2, borderColor: '#f5c000', marginBottom: 12, backgroundColor: 'rgba(245,192,0,0.08)' },
  btnPeladaText: { color: '#f5c000', fontWeight: 'bold', fontSize: 16 },
  btnCampeonato: { borderRadius: 10, marginHorizontal: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 2, borderColor: '#a855f7', backgroundColor: 'rgba(168,85,247,0.08)' },
  btnCampeonatoText: { color: '#a855f7', fontWeight: 'bold', fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  modalBox: { backgroundColor: '#0c1a35', borderRadius: 16, padding: 24, width: '85%', borderWidth: 1, borderColor: '#f5c000' },
  modalScroll: { maxHeight: 520 },
  modalTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 16, color: '#f5c000', textAlign: 'center' },
  modalLabel: { color: '#94a3b8', fontSize: 13, marginBottom: 6 },
  modalAviso: { fontSize: 12, color: '#f5c000', marginBottom: 16, backgroundColor: 'rgba(245,192,0,0.08)', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(245,192,0,0.3)' },
  modalInput: { borderWidth: 1, borderColor: '#1a3a6e', borderRadius: 8, padding: 12, fontSize: 15, color: '#fff', marginBottom: 12, backgroundColor: '#050d1a' },
  toggleLinha: { borderWidth: 1, borderColor: '#1a3a6e', borderRadius: 8, padding: 12, marginBottom: 12, backgroundColor: '#050d1a' },
  toggleLinhaAtivo: { borderColor: '#f5c000', backgroundColor: 'rgba(245,192,0,0.1)' },
  toggleTexto: { color: '#fff', fontSize: 14 },
  dicaRegras: { color: '#3a5070', fontSize: 12, textAlign: 'center', marginBottom: 12 },
  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 4 },
  modalBtnSalvar: { flex: 1, backgroundColor: '#0066ff', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  modalBtnSalvarText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  modalBtnCancelar: { flex: 1, backgroundColor: '#ef4444', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  modalBtnCancelarText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
});