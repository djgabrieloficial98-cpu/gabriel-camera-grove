# Ponte privada de vídeo — Mac Mini M1

## Onde estão os arquivos

No projeto, `ponte/` fica na raiz, ao lado de `src/` e `package.json`.
O pacote ZIP contém essa pasta com `iniciar.sh`, este guia e `test-ponte.py`.
Ela não é instalada automaticamente no seu Mac. Baixe e extraia o ZIP em Downloads.
O arquivo `iniciar.sh` existe e contém o iniciador completo.

## Programas e custo

- **MediaMTX v1.15.2**: recebe RTSP e gera HLS; licença MIT, sem mensalidade.
- **mkcert v1.4.4**: cria HTTPS confiável neste Mac; licença BSD, sem mensalidade.
- **Terminal, Bash, curl e tar**: já disponíveis no macOS.
- **Chrome atualizado** recomendado para testar o painel e a gravação; Safari pode
  reproduzir HLS, mas a captura usada para gravar pode não estar disponível.
- **VLC é opcional**, apenas para diagnosticar RTSP localmente.

O iniciador baixa os dois programas nativos para Apple Silicon na primeira
execução. Não exige Homebrew, Docker, Python, FFmpeg, cloudflared nem assinatura.
Python só é usado pelo teste automatizado opcional, não pela ponte.
Requer internet na instalação e para abrir o painel hospedado.
O software da ponte é gratuito; energia, internet e o painel/armazenamento no
Lovable Cloud são separados. Não há garantia de armazenamento ilimitado gratuito
nem de custo zero de toda a aplicação.

## Iniciar no Mac

1. Conecte o Mac à mesma rede das câmeras (192.168.1.x).
2. Extraia o ZIP e mova a pasta `ponte` para Downloads, se necessário.
3. Abra Terminal e execute:

   ```bash
   cd "$HOME/Downloads/ponte"
   bash iniciar.sh
   ```

   Se ela estiver em outro lugar, digite `cd ` no Terminal, arraste a pasta
   `ponte` para a janela e pressione Enter; depois execute `bash iniciar.sh`.

4. Na primeira vez, leia o aviso e digite `SIM` para instalar a autoridade local
   do mkcert. O macOS pode pedir a senha de administrador do Mac. Isso altera a
   confiança de certificados neste computador. Não compartilhe `rootCA-key.pem`.
   Não desative a verificação HTTPS. Para remover essa confiança posteriormente:
   `./mkcert -uninstall` (isso afeta outros certificados criados por mkcert).
5. Cole a URL HTTPS do painel que você está abrindo no navegador. Use a URL da
   página, não a URL RTSP. O programa permite essa origem na resposta HLS.
   O endereço de prévia deste projeto é:
   `https://id-preview--0c2249b7-16d1-4bb4-80e4-51be584b3f84.lovable.app`.
   Se o painel estiver dentro do editor e não funcionar, abra essa prévia em uma
   aba separada. Quando mudar de endereço do painel, reinicie a ponte com a nova URL.
6. Informe o usuário e a senha de cada câmera. Enter aceita usuário `admin`.
   Senha vazia pula uma câmera: você pode testar apenas o ESCRITÓRIO.
   Não use o e-mail ou a senha do painel. As senhas não aparecem ao digitar.
7. Mantenha o Terminal aberto. Para encerrar, pressione Ctrl+C.

## Como o vídeo chega ao painel

```text
Câmera na rede local → RTSP/TCP → MediaMTX no Mac
                                     ↓ HLS por HTTPS local
                          navegador do mesmo Mac → painel
```

O navegador busca diretamente o HLS da ponte; o servidor do painel não consegue
acessar o IP privado da câmera e não precisa receber a senha RTSP.
Depois de entrar no painel, abra a câmera, clique em editar e cole no campo
**Endereço do vídeo ao vivo (HLS)**:

- ESCRITÓRIO: `https://127.0.0.1:8888/escritorio/index.m3u8`
- ESTÚDIO: `https://127.0.0.1:8888/estudio/index.m3u8` (só se configurado).

Salve e abra a visualização individual da câmera. Se o navegador solicitar
permissão para acessar a rede local, autorize para esse painel. Políticas do
navegador ou de uma prévia incorporada podem bloquear esse acesso; a integração
precisa ser testada no Mac, não está garantida apenas pelo início do programa.

Os endereços são fixos enquanto a porta for 8888 e funcionam somente nesse Mac.
No celular ou em outro computador, `127.0.0.1` aponta para o próprio aparelho,
não para o Mac. Este pacote não oferece acesso remoto nem expõe vídeo por túnel
público. A ponte só escuta em 127.0.0.1; outros usuários/processos do mesmo Mac
podem acessar esse serviço local. Use um Mac de confiança com sessão protegida.

## Confirmação obrigatória

**A transmissão NÃO está verificada.** Iniciar o serviço HTTPS ou mostrar uma
URL não confirma imagem real. Até agora não há confirmação do vídeo real das
suas câmeras no painel nem de uma gravação real.

1. Confirme uma imagem real reconhecível no painel, com movimento atual.
2. Teste uma gravação curta, pare, salve e reproduza o arquivo salvo.
3. Só então considere transmissão e gravação verificadas separadamente.

Gravar no painel envia o trecho capturado ao Lovable Cloud por uma autorização
temporária de envio. A ponte não envia automaticamente o vídeo ao Cloud.
Para manter tudo apenas no Mac, não use a gravação do painel; gravação local
pode ser feita separadamente no VLC.

## Se não aparecer imagem

- Abra `https://127.0.0.1:8888/escritorio/` no navegador do Mac. Se houver erro de
  certificado, confira a instalação do mkcert e reinicie o navegador.
- Se a página local mostrar vídeo, mas o painel não, confira a URL do painel
  informada ao iniciar, permissão de rede local e se está usando o mesmo Mac.
- Se nem a página local mostrar vídeo, teste o endereço abaixo no VLC em
  Mídia → Abrir transmissão de Rede, informando as credenciais quando solicitadas:
  `rtsp://192.168.1.36:554/cam/realmonitor?channel=1&subtype=0`.
- Confira IP, credenciais, habilitação RTSP e conectividade da câmera.
  MediaMTX reempacota o vídeo; não converte codecs incompatíveis. Prefira H.264
  na câmera. Vídeo no VLC não garante compatibilidade no navegador.
- Se o conversor não iniciar, outra aplicação pode estar usando a porta 8888.
- Não abra portas no roteador e não compartilhe arquivos com senhas.

## Arquivos privados e testes

`mediamtx-run.yml` é criado com acesso restrito durante a execução e contém as
credenciais. Ao encerrar normalmente, o iniciador apaga esse arquivo e os logs
temporários. Uma queda de energia pode deixá-lo na pasta: apague-o antes de
compartilhar. `local-key.pem` também é privado e fica no Mac.
O pacote entregue não inclui senhas, certificados privados ou binários.

O teste opcional `python3 test-ponte.py` exercita o iniciador com programas
simulados: valida configuração, escape de credenciais e limpeza. Não verifica
as câmeras, a instalação no macOS ou vídeo real no painel.

## Referências

- https://github.com/bluenviron/mediamtx/tree/v1.15.2
- https://github.com/bluenviron/mediamtx/blob/v1.15.2/mediamtx.yml
- https://mediamtx.org/docs/read/hls
- https://github.com/FiloSottile/mkcert
