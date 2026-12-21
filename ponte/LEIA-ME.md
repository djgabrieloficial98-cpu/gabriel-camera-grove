# Ponte de vídeo do painel

O painel está na internet e as câmeras estão na sua rede local. Este pacote
transforma o vídeo das câmeras em um endereço HTTPS que o painel consegue abrir.

## Como usar

1. Abra o **Terminal** no computador que está na mesma rede das câmeras.
2. Vá até esta pasta:
   ```text
   cd caminho/para/ponte
   ```
3. Rode:
   ```text
   bash iniciar.sh
   ```
4. O programa baixa o conversor e o túnel na primeira execução, depois pede a
   senha de cada câmera (a chave criada no aplicativo Mibo, não a senha do painel).
5. Ele mostra dois endereços terminando em `index.m3u8`.
6. Abra o painel, entre com o seu login, edite a câmera e cole o endereço no campo
   **Endereço do vídeo ao vivo (HLS)**. Salve.
7. Deixe a janela do Terminal aberta. Fechar a janela interrompe o vídeo.

## Observações

- O endereço HTTPS muda cada vez que o programa é reiniciado. Se isso acontecer,
  cole o novo endereço na câmera.
- O arquivo `mediamtx-run.yml` guarda as senhas das câmeras neste computador.
  Ele não vai para o projeto.
- Se aparecer "Ainda sem vídeo", confira a senha da câmera e se o computador está
  na mesma rede que ela.
