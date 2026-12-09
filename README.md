# InTime
Sistema demonstrativo de ponto por reconhecimento facial, em português. O painel Next.js cadastra organizações e colaboradores. O terminal Android (Capacitor) abre a câmera frontal após a vinculação, acompanha três piscadas e solicita uma marcação ao Supabase. O mesmo terminal abre em um navegador HTTPS.

## Rodar o painel
1. Use Node.js 22.12+ e crie um projeto Supabase. Em projeto vazio, execute **supabase/schema.sql** e depois **supabase/deepface.sql**. Em banco existente, aplique apenas **supabase/deepface.sql** uma vez, durante a atualização dos terminais.
2. Em Authentication → Users, crie um usuário gestor com e-mail confirmado e senha.
3. Copie **.env.example** para **.env.local**. Preencha a URL do projeto e a chave pública anon ou publishable. Defina SUPABASE_SERVICE_ROLE_KEY exclusivamente no servidor Next.js, sem o prefixo NEXT_PUBLIC_.
4. Na raiz, rode `npm install` e `npm run dev`. Abra http://localhost:3000 e entre com o gestor. A primeira instalação baixa dependências e modelos. Versione o package-lock.json gerado.
5. Crie uma organização. Em **Colaboradores**, informe matrícula, nome e uma foto frontal bem iluminada. A foto é processada no navegador. O cadastro guarda o vetor de busca e uma foto JPEG de referência. Para cadastros anteriores, abra **Colaboradores → Atualizar foto de cadastro**.
6. Em **Terminais**, gere uma chave por aparelho. Abra o terminal, cole a chave e permita a câmera. Nas aberturas seguintes a câmera inicia automaticamente. Faça três piscadas deliberadas, reabrindo os dois olhos entre elas.
7. Em **Marcações**, clique em Atualizar. A lista exibe os últimos 100 registros, com horário do servidor apresentado no fuso do navegador, colaborador e terminal.

## Verificação no painel
A rota POST /api/punch do próprio Next.js roda o [FaceAPI](https://github.com/vladmandic/face-api) (código MIT) com TensorFlow.js e WebAssembly. O build inclui o detector, os pontos do rosto e o modelo de reconhecimento. O terminal web usa a origem atual. O APK obtém o endereço do painel da chave de vinculação. Ao atualizar um APK já vinculado, informe o endereço do painel uma vez.

Em bancos que já executaram supabase/deepface.sql, as funções e os cadastros são compatíveis com o novo motor. Na Vercel configure SUPABASE_SERVICE_ROLE_KEY como segredo do servidor e faça o deploy. O APK só precisa das variáveis públicas.

## Publicar e gerar Android
- GitHub: extraia a pasta e faça um commit de seu conteúdo no repositório adryanribee/InTime. O vídeo e a foto dos colaboradores ficam fora do código.
- Vercel: importe o repositório com preset Next.js e configure as três variáveis de .env.example. Use **npm run build** como Build Command para incluir os modelos.
- APK no GitHub: em Settings → Secrets and variables → Actions → Variables, cadastre as duas variáveis públicas. Em Actions, execute **Compilar web e APK**. Ao concluir, baixe o artefato intime-android-debug e extraia app-debug.apk. A compilação é iniciada manualmente.
- APK local: instale Android Studio com SDK Android 35 e JDK 21. Na primeira execução rode `npm run android:init`, depois `npx cap open android`. No Android Studio gere um APK de debug. Após mudanças no terminal, rode `npm run android:sync`. Para distribuição futura na Play Store, configure a assinatura de release e gere um AAB.
- A câmera no navegador requer HTTPS ou localhost. O APK inclui o leitor e os modelos, mas precisa de internet para confirmar a marcação. Uma falha de rede não exibe recibo de sucesso. Não há fila offline nesta versão.

## Como a identificação funciona
O terminal compara a geometria dos olhos com a abertura inicial. Perder o rosto, trocar de pessoa, ultrapassar 20 segundos ou detectar duas pessoas reinicia o desafio. A seleção do candidato usa distância euclidiana entre vetores de 128 valores e considera apenas colaboradores da organização vinculada. O servidor rejeita distância acima de 0,48 ou diferença menor que 0,06 entre os dois melhores candidatos. O serviço compara a foto desse candidato com o quadro da terceira piscada calculando no servidor os dois descritores com FaceAPI e exigindo um único rosto em cada foto e distância de até 0,48. Apenas verified verdadeiro autoriza a gravação. A captura fica em memória e o terminal recebe o recibo ou uma recusa. Esses parâmetros são iniciais e exigem calibração em aparelhos e condições reais.

O banco registra o instante da batida, serializa gravações por colaborador, rejeita nova batida em menos de 60 segundos e devolve o mesmo recibo para a repetição da mesma tentativa. A chave de terminal é armazenada como hash no banco. Em caso de perda do aparelho, revogue a chave pelo painel.

## Validação
Execute `npm test` para os testes da contagem de piscadas. Para o teste integrado, crie duas organizações, cadastre uma pessoa em apenas uma delas e teste o mesmo rosto nos dois terminais. Verifique também rosto desconhecido, duas pessoas no quadro, permissão de câmera negada, conexão interrompida e marcação repetida.

## Limite do protótipo
A verificação das piscadas ocorre no cliente. Um cliente modificado pode contornar o desafio, e um vídeo pode simular piscadas. Use dados de teste e valide identificação, rejeições e tempo de resposta em dispositivos reais antes de usar dados de funcionários. O projeto não foi homologado para uso como registrador trabalhista.
