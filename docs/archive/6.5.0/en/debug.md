# Debugging Addax

If you want to modify or debug Addax source code locally, you can use [IntelliJ IDEA](https://www.jetbrains.com/idea/) in either **local debugging** mode (both source code and binary distribution are on your machine) or **remote debugging** mode (source code is local, while Addax runs on a remote server).

## Local Debugging

### Setup Assumptions

Suppose Addax is unpacked at `/opt/app/addax/4.0.3` and has a `job/job.json` file:

<<<@/public/assets/jobs/quickstart.json

Assume you want to step through `parseMixupFunctions` in `streamreader` to see why a job behaves unexpectedly.

### Configure IntelliJ IDEA

1. Open the `addax` source repository in IntelliJ IDEA, open `plugin/reader/streamreader/StreamReader.java`, locate `parseMixupFunctions`, and set a breakpoint in the gutter:

   ![setup debug point](/images/debug-1.png)

2. Open **Run → Edit Configurations...**, click `+`, and choose **Application**:
   - **Name**: Any descriptive name.
   - **Run on**: `Local machine`.
   - **Build and run**:
     - **JDK**: Select JDK 17 (recommended).
     - **Module**: `addax-core`.
     - **Main class**: `com.wgzhao.addax.core.Engine`.
     - Click **Modify options → Add VM Options**, and set `-Daddax.home=/opt/app/addax/4.0.3`. If your reader or writer depends on jars under `lib`, also add `-classpath .:/opt/app/addax/4.0.3/lib/*`.
     - **Program arguments**: `-job job/job.json`.
   - **Working directory**: `/opt/app/addax/4.0.3`.

   Click **Apply**:

   ![setup debug configuration](/images/debug-2.png)

3. Click **OK**. Select your new run configuration in the top toolbar:

   ![debug profile](/images/debug-3.png)

4. Click the green **Debug** bug icon to start debugging:

   ![run debug](/images/debug-4.png)

## Remote Debugging

### Setup Assumptions

Suppose Addax is deployed on a remote host `192.168.1.100` under `/opt/addax/4.0.3` with the same `job/job.json`.

::: warning Port 9999 availability
Remote debugging opens port `9999` on the remote host. Make sure port `9999` is free, or change it as shown below.
:::

To change the debug port:

1. Open `bin/addax.sh`.
2. Locate `address=0.0.0.0:9999` around line 24.
3. Replace `9999` with an available port and save.

### Configure IntelliJ IDEA for Remote Debugging

1. Set a breakpoint in `plugin/reader/streamreader/StreamReader.java` on `parseMixupFunctions`:

   ![setup debug point](/images/debug-1.png)

2. Open **Run → Edit Configurations...**, click `+`, and choose **Remote JVM Debug**:
   - **Name**: Any descriptive name.
   - **Host**: `192.168.1.100`.
   - **Port**: `9999` (or your custom port).

   Click **Apply** and **OK**:

   ![setup remote debug config](/images/debug-5.png)

3. Select the remote configuration in the toolbar:

   ![remote debug profile](/images/debug-6.png)

### Run and Attach

1. Start Addax on the remote server with `-d`:

   ```shell
   bin/addax.sh -d job/job.json
   ```

   You should see the JVM waiting for a debugger connection on port `9999`:

   ```shell
   Listening for transport dt_socket at address: 9999
   ```

2. Click the green **Debug** icon in IntelliJ IDEA to attach and step through the code:

   ![running remote debug](/images/debug-7.png)
