type DeploymentStatus = 'building' | 'deployed' | 'failed';

interface DeploymentSteps {
  download: () => Promise<void>;
  build: () => Promise<void>;
  upload: () => Promise<void>;
  setStatus: (status: DeploymentStatus) => Promise<unknown>;
}

export async function deploy(steps: DeploymentSteps): Promise<void> {
  await steps.setStatus('building');

  try {
    await steps.download();
    await steps.build();
    await steps.upload();
  } catch (error) {
    await steps.setStatus('failed');
    throw error;
  }

  await steps.setStatus('deployed');
}
