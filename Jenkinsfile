pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
  }

  environment {
    NODE_VERSION = '20.19.0'
    NODE_HOME = "${WORKSPACE}/.node"
    PATH = "${WORKSPACE}/.node/bin:${env.PATH}"
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Bootstrap Node') {
      steps {
        sh '''
          set -e
          if [ ! -x "$NODE_HOME/bin/node" ]; then
            rm -rf "$NODE_HOME"
            mkdir -p "$NODE_HOME"
            curl -fsSL "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.gz" \
              | tar -xz --strip-components=1 -C "$NODE_HOME"
          fi
          node -v
          npm -v
        '''
      }
    }

    stage('Install') {
      steps {
        sh 'npm ci'
      }
    }

    stage('Build') {
      steps {
        sh 'NODE_ENV=production npm run build'
      }
    }

    stage('Deploy') {
      steps {
        // Inline bash/heredoc Jenkins dash'te kırılıyor; ayrı POSIX script kullan.
        sh 'chmod +x scripts/deploy.sh && sh scripts/deploy.sh'
      }
    }
  }

  post {
    success {
      echo 'spinalmanca pipeline completed successfully (port 3006).'
    }
    failure {
      echo 'spinalmanca pipeline failed. /opt/spinalmanca/.env veya Docker bridge_network kontrol edin.'
    }
  }
}
