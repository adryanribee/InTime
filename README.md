# InTime
Sistema demonstrativo de ponto por reconhecimento facial, em português. O painel Next.js cadastra organizações e colaboradores. O terminal Android (Capacitor) abre a câmera frontal após a vinculação, acompanha três piscadas e solicita uma marcação ao Supabase. O mesmo terminal abre em um navegador HTTPS.

## Rodar o painel
1. Use Node.js 22.12+ e crie um projeto Supabase. Execute **supabase/schema.sql** uma vez no SQL Editor de um projeto vazio.
2. Em Authentication → Users, crie um usuário gestor com e-mail confirmado e senha.
3. Copie **.env.example** para **.env.local**. Preencha a URL do projeto e a chave pública anon ou publishable. Nunca use service_role ou secret key.
4. Na raiz, rode `npm install` e `npm run dev`. Abra http://localhost:3000 e entre com o gestor. A primeira instalação baixa dependências e modelos. Versione o package-lock.json gerado.
5. Crie uma organização. Em **Colaboradores**, informe matrícula, nome e uma foto frontal bem iluminada. A foto é processada no navegador. Somente o vetor facial é enviado para cadastro.
6. Em **Terminais**, gere uma chave por aparelho. Abra o terminal, cole a chave e permita a câmera. Nas aberturas seguintes a câmera inicia automaticamente. Faça três piscadas deliberadas, reabrindo os dois olhos entre elas.
7. Em **Marcações**, clique em Atualizar. A lista exibe os últimos 100 registros, com horário do servidor apresentado no fuso do navegador, colaborador e terminal.

## Publicar e gerar Android
- GitHub: extraia a pasta e faça um commit de seu conteúdo no repositório adryanribee/InTime. O vídeo e a foto dos colaboradores ficam fora do código.
- Vercel: importe o repositório com preset Next.js e configure as duas variáveis de .env.example. Use **npm run build** como Build Command para incluir os modelos.
- APK no GitHub: em Settings → Secrets and variables → Actions → Variables, cadastre as duas variáveis públicas. Em Actions, execute **Compilar web e APK**. Ao concluir, baixe o artefato intime-android-debug e extraia app-debug.apk. A compilação é iniciada manualmente.
- APK local: instale Android Studio com SDK Android 35 e JDK 21. Na primeira execução rode `npm run android:init`, depois `npx cap open android`. No Android Studio gere um APK de debug. Após mudanças no terminal, rode `npm run android:sync`. Para distribuição futura na Play Store, configure a assinatura de release e gere um AAB.
- A câmera no navegador requer HTTPS ou localhost. O APK inclui o leitor e os modelos, mas precisa de internet para confirmar a marcação. Uma falha de rede não exibe recibo de sucesso. Não há fila offline nesta versão.

## Como a identificação funciona
O terminal compara a geometria dos olhos com a abertura inicial. Perder o rosto, trocar de pessoa, ultrapassar 20 segundos ou detectar duas pessoas reinicia o desafio. A identificação final usa distância euclidiana entre vetores de 128 valores e considera apenas colaboradores da organização vinculada. O servidor rejeita distância acima de 0,48 ou diferença menor que 0,06 entre os dois melhores candidatos. Esses parâmetros são iniciais e exigem calibração em aparelhos e condições reais.

O banco registra o instante da batida, serializa gravações por colaborador, rejeita nova batida em menos de 60 segundos e devolve o mesmo recibo para a repetição da mesma tentativa. A chave de terminal é armazenada como hash no banco. Em caso de perda do aparelho, revogue a chave pelo painel.

## Validação
Execute `npm test` para os testes da contagem de piscadas. Para o teste integrado, crie duas organizações, cadastre uma pessoa em apenas uma delas e teste o mesmo rosto nos dois terminais. Verifique também rosto desconhecido, duas pessoas no quadro, permissão de câmera negada, conexão interrompida e marcação repetida.

## Limite do protótipo
A verificação das piscadas ocorre no cliente. Um cliente modificado pode contornar o desafio, e um vídeo pode simular piscadas. Use dados de teste e valide identificação, rejeições e tempo de resposta em dispositivos reais antes de usar dados de funcionários. O projeto não foi homologado para uso como registrador trabalhista.
